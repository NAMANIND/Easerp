/**
 * Customer ledger maths (no database). Balance = opening + bills + unbilled challans − payments.
 * Per-document paid/overdue status comes from payment allocations, then any unallocated credit is
 * applied oldest-first so aging always agrees with the balance.
 */
import { applyCredit, docKey, type OpenDoc } from "./allocation";

export interface BookBill { id: string; number: string; date: Date; dueDate: Date; total: bigint; createdAt: Date }
export interface BookChallan { id: string; bookNo: string; billNo: string; date: Date; total: bigint; status: "OPEN" | "PAPER_ONLY"; createdAt: Date }
export interface BookPayment { id: string; date: Date; amount: bigint; mode: string; reference: string | null; createdAt: Date }
export interface BookAlloc { paymentId: string; billId: string | null; challanId: string | null; amount: bigint }

export interface Book {
  customer: { id: string; name: string; openingBalance: bigint; creditDays: number | null; createdAt: Date };
  /** ACTIVE bills only. */
  bills: BookBill[];
  /** Challans that still count as dues: OPEN and PAPER_ONLY (BILLED ones are replaced by their bill). */
  challans: BookChallan[];
  /** Non-voided payments only. */
  payments: BookPayment[];
  /** Allocations of non-voided payments only. */
  allocations: BookAlloc[];
}

export type DocStatus = "paid" | "partial" | "unpaid";
export interface LedgerDoc {
  key: string;
  kind: "opening" | "challan" | "bill";
  id: string | null;
  label: string;
  date: Date;
  dueDate: Date;
  total: bigint;
  paid: bigint;
  outstanding: bigint;
  status: DocStatus;
  daysOverdue: number;
}
export interface AgingBuckets { notDue: bigint; d1to15: bigint; d16to30: bigint; d30plus: bigint }
export interface LedgerEntry {
  date: Date;
  kind: "opening" | "challan" | "bill" | "payment";
  id: string | null;
  label: string;
  debit: bigint;
  credit: bigint;
  balance: bigint;
  /** When the entry was saved (null for the opening balance). */
  createdAt: Date | null;
}
export interface Statement {
  customerId: string;
  balance: bigint;
  credit: bigint;
  unbilledTotal: bigint;
  unbilledCount: number;
  overdueTotal: bigint;
  aging: AgingBuckets;
  docs: LedgerDoc[];
  entries: LedgerEntry[];
}

const DAY = 86_400_000;
const rank = (k: string) => (k === "opening" ? 0 : k === "payment" ? 2 : 1);
const addDays = (d: Date, n: number) => new Date(+d + n * DAY);
export const startOfUtcDay = (d: Date) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));

export function emptyAging(): AgingBuckets {
  return { notDue: 0n, d1to15: 0n, d16to30: 0n, d30plus: 0n };
}
export function addToBucket(a: AgingBuckets, daysOverdue: number, amount: bigint) {
  if (daysOverdue <= 0) a.notDue += amount;
  else if (daysOverdue <= 15) a.d1to15 += amount;
  else if (daysOverdue <= 30) a.d16to30 += amount;
  else a.d30plus += amount;
}

export function buildStatement(book: Book, defaultCreditDays: number, today: Date): Statement {
  const creditDays = book.customer.creditDays ?? defaultCreditDays;
  const t0 = startOfUtcDay(today);

  interface Raw { key: string; kind: LedgerDoc["kind"]; id: string | null; label: string; date: Date; dueDate: Date; total: bigint; seq: number; unbilled: boolean; createdAt: Date | null }
  const raws: Raw[] = [];
  if (book.customer.openingBalance > 0n) {
    // old dues pre-date everything recorded here: date them on or before the earliest document
    const earliest = [...book.challans.map((c) => c.date), ...book.bills.map((b) => b.date), ...book.payments.map((p) => p.date)];
    const date = new Date(Math.min(+startOfUtcDay(book.customer.createdAt), ...earliest.map(Number)));
    raws.push({ key: "opening", kind: "opening", id: null, label: "Opening balance", date, dueDate: addDays(date, creditDays), total: book.customer.openingBalance, seq: -1, unbilled: false, createdAt: null });
  }
  for (const c of book.challans) {
    raws.push({ key: docKey({ kind: "challan", id: c.id }), kind: "challan", id: c.id, label: `Challan ${c.bookNo}/${c.billNo}`, date: c.date, dueDate: addDays(c.date, creditDays), total: c.total, seq: +c.createdAt, unbilled: true, createdAt: c.createdAt });
  }
  for (const b of book.bills) {
    raws.push({ key: docKey({ kind: "bill", id: b.id }), kind: "bill", id: b.id, label: `Bill ${b.number}`, date: b.date, dueDate: b.dueDate, total: b.total, seq: +b.createdAt, unbilled: false, createdAt: b.createdAt });
  }

  // paid per document from stored allocations (allocations pointing at documents that no longer count are ignored)
  const alloc = new Map<string, bigint>();
  for (const a of book.allocations) {
    const key = a.billId ? `bill:${a.billId}` : a.challanId ? `challan:${a.challanId}` : "opening";
    alloc.set(key, (alloc.get(key) ?? 0n) + a.amount);
  }
  const totalPaid = book.payments.reduce((s, p) => s + p.amount, 0n);
  let allocatedToLive = 0n;
  const open: OpenDoc[] = raws.map((r) => {
    const paid = alloc.get(r.key) ?? 0n;
    const capped = paid > r.total ? r.total : paid;
    allocatedToLive += capped;
    return { ref: r.kind === "opening" ? { kind: "opening" } : { kind: r.kind, id: r.id! } as never, key: r.key, date: r.date, seq: r.seq, outstanding: r.total - capped };
  });
  const credit = totalPaid - allocatedToLive;
  const { docs: afterCredit, creditLeft } = applyCredit(open, credit > 0n ? credit : 0n);
  const outstandingByKey = new Map(afterCredit.map((d) => [d.key, d.outstanding]));

  const aging = emptyAging();
  let overdueTotal = 0n;
  let unbilledTotal = 0n;
  let unbilledCount = 0;
  const docs: LedgerDoc[] = raws
    .map((r) => {
      const outstanding = outstandingByKey.get(r.key) ?? 0n;
      const paid = r.total - outstanding;
      const daysOverdue = outstanding > 0n ? Math.floor((+t0 - +startOfUtcDay(r.dueDate)) / DAY) : 0;
      if (outstanding > 0n) {
        addToBucket(aging, daysOverdue, outstanding);
        if (daysOverdue > 0) overdueTotal += outstanding;
      }
      if (r.unbilled) { unbilledTotal += r.total; unbilledCount += 1; }
      const status: DocStatus = outstanding === 0n ? "paid" : paid > 0n ? "partial" : "unpaid";
      return { key: r.key, kind: r.kind, id: r.id, label: r.label, date: r.date, dueDate: r.dueDate, total: r.total, paid, outstanding, status, daysOverdue };
    })
    .sort((a, b) => +a.date - +b.date);

  // chronological ledger with a running balance
  const events: Omit<LedgerEntry, "balance">[] = [
    ...raws.map((r) => ({ date: r.date, kind: r.kind, id: r.id, label: r.label, debit: r.total, credit: 0n, createdAt: r.createdAt })),
    ...book.payments.map((p) => ({ date: p.date, kind: "payment" as const, id: p.id, label: `Payment (${p.mode.toLowerCase()})${p.reference ? " " + p.reference : ""}`, debit: 0n, credit: p.amount, createdAt: p.createdAt })),
  ].sort((a, b) => +a.date - +b.date || rank(a.kind) - rank(b.kind));
  let running = 0n;
  const entries = events.map((e) => ({ ...e, balance: (running += e.debit - e.credit) }));

  return { customerId: book.customer.id, balance: running, credit: creditLeft, unbilledTotal, unbilledCount, overdueTotal, aging, docs, entries };
}
