import type { TenantCtx } from "../../auth/context";
import { formatINR } from "../../../shared/money";

export type SearchKind = "customer" | "bill" | "challan" | "worker" | "site" | "contract" | "fund" | "payable" | "txn";

export interface SearchHit { id: string; kind: SearchKind; title: string; subtitle: string; href: string }
export interface SearchGroup { kind: SearchKind; label: string; hits: SearchHit[] }

const PER_GROUP = 5;
const day = (d: Date) => d.toISOString().slice(0, 10);
const has = (v: string) => ({ contains: v, mode: "insensitive" as const });

/** "1500" or "1,500.50" → paise, so typing an amount finds the entry with that amount. */
function asPaise(q: string): bigint | null {
  const t = q.replace(/[,₹\s]/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(t)) return null;
  const [r, p = ""] = t.split(".");
  return BigInt(r!) * 100n + BigInt(p.padEnd(2, "0") || "0");
}

/**
 * Search everything this person is allowed to see, in one call. Each area is searched only when their role holds the
 * permission that opens that area, so a Supervisor never learns that a customer or a bill exists. Areas run in parallel
 * and each returns at most a handful of rows: the page this is for is a jump list, not a report.
 */
export async function globalSearch(ctx: TenantCtx, raw: string): Promise<SearchGroup[]> {
  const q = raw.trim();
  if (q.length < 2) return [];
  const amount = asPaise(q);
  const billing = ctx.can("billing:view");
  const payroll = ctx.can("payroll:view");
  const money = ctx.can("money:view");
  const db = ctx.db;

  const jobs: Array<Promise<SearchGroup | null>> = [];
  const add = (kind: SearchKind, label: string, run: () => Promise<SearchHit[]>) =>
    jobs.push(run().then((hits) => (hits.length ? { kind, label, hits } : null)));

  if (billing) {
    add("customer", "Customers", async () => (await db.customer.findMany({
      where: { OR: [{ name: has(q) }, { phone: has(q) }, { gstin: has(q) }] }, orderBy: { name: "asc" }, take: PER_GROUP,
    })).map((c) => ({ id: c.id, kind: "customer", title: c.name, subtitle: [c.phone, c.gstin].filter(Boolean).join(" · ") || "Customer", href: `/billing/customers/${c.id}` })));

    add("bill", "Bills", async () => (await db.bill.findMany({
      where: { OR: [{ number: has(q) }, { poNo: has(q) }, { customer: { name: has(q) } }, ...(amount !== null ? [{ total: amount }] : [])] },
      include: { customer: { select: { name: true } } }, orderBy: { date: "desc" }, take: PER_GROUP,
    })).map((b) => ({ id: b.id, kind: "bill", title: `Bill ${b.number}`, subtitle: [b.customer.name, day(b.date), formatINR(b.total), b.status === "ACTIVE" ? null : "Deleted"].filter(Boolean).join(" · "), href: `/billing/bills/${b.id}` })));

    add("challan", "Challans", async () => (await db.challan.findMany({
      where: { OR: [{ bookNo: has(q) }, { billNo: has(q) }, { customer: { name: has(q) } }, ...(amount !== null ? [{ total: amount }] : [])] },
      include: { customer: { select: { id: true, name: true } } }, orderBy: { date: "desc" }, take: PER_GROUP,
    })).map((c) => ({ id: c.id, kind: "challan", title: `Challan ${c.bookNo}/${c.billNo}`, subtitle: [c.customer.name, day(c.date), formatINR(c.total), c.status === "VOID" ? "Deleted" : null].filter(Boolean).join(" · "), href: `/billing/customers/${c.customer.id}` })));
  }

  if (payroll) {
    add("worker", "Workers", async () => (await db.worker.findMany({
      where: { OR: [{ name: has(q) }, { phone: has(q) }] }, orderBy: { name: "asc" }, take: PER_GROUP,
    })).map((w) => ({ id: w.id, kind: "worker", title: w.name, subtitle: [w.phone, w.leftOn ? "Left" : null].filter(Boolean).join(" · ") || "Worker", href: `/payroll/workers/${w.id}` })));

    add("site", "Sites", async () => (await db.site.findMany({
      where: { OR: [{ name: has(q) }, { address: has(q) }] }, orderBy: { name: "asc" }, take: PER_GROUP,
    })).map((s) => ({ id: s.id, kind: "site", title: s.name, subtitle: s.address ?? "Site", href: `/payroll/sites/${s.id}` })));
  }

  if (money) {
    add("contract", "Contracts", async () => (await db.contract.findMany({
      where: { OR: [{ name: has(q) }, { customer: { name: has(q) } }] }, include: { customer: { select: { name: true } } }, orderBy: { createdAt: "desc" }, take: PER_GROUP,
    })).map((c) => ({ id: c.id, kind: "contract", title: c.name, subtitle: [c.customer?.name, c.status === "CLOSED" ? "Closed" : null].filter(Boolean).join(" · ") || "Contract", href: `/money/contracts/${c.id}` })));

    add("fund", "Funds", async () => (await db.fund.findMany({
      where: { txn: { voidedAt: null }, OR: [{ name: has(q) }, { contract: { name: has(q) } }, { txn: { counterpartyName: has(q) } }, ...(amount !== null ? [{ txn: { amount } }] : [])] },
      include: { contract: { select: { name: true } }, txn: { select: { counterpartyName: true, amount: true, date: true } } }, orderBy: { txn: { date: "desc" } }, take: PER_GROUP,
    })).map((f) => ({ id: f.id, kind: "fund", title: f.name ?? f.txn.counterpartyName ?? "Fund", subtitle: [f.contract?.name, formatINR(f.txn.amount), day(f.txn.date)].filter(Boolean).join(" · "), href: `/money/funds/${f.id}` })));

    add("payable", "To pay", async () => (await db.payable.findMany({
      where: { voidedAt: null, OR: [{ partyName: has(q) }, { note: has(q) }, ...(amount !== null ? [{ amount }] : [])] }, orderBy: { billDate: "desc" }, take: PER_GROUP,
    })).map((p) => ({ id: p.id, kind: "payable", title: p.partyName, subtitle: [formatINR(p.amount), day(p.billDate), p.status === "OPEN" ? "Unpaid" : "Settled"].join(" · "), href: `/money/payables/${p.id}` })));

    add("txn", "Transactions", async () => (await db.moneyTxn.findMany({
      where: { voidedAt: null, OR: [{ counterpartyName: has(q) }, { note: has(q) }, { reference: has(q) }, ...(amount !== null ? [{ amount }] : [])] },
      include: { category: { select: { name: true } } }, orderBy: [{ date: "desc" }, { createdAt: "desc" }], take: PER_GROUP,
    })).map((t) => ({ id: t.id, kind: "txn", title: t.counterpartyName ?? t.category?.name ?? (t.direction === "IN" ? "Money in" : t.direction === "OUT" ? "Money out" : "Transfer"), subtitle: [t.direction === "IN" ? "In" : t.direction === "OUT" ? "Out" : "Moved", formatINR(t.amount), day(t.date), t.note].filter(Boolean).join(" · "), href: `/money/txns?q=${encodeURIComponent(q)}` })));
  }

  return (await Promise.all(jobs)).filter((g): g is SearchGroup => g !== null);
}
