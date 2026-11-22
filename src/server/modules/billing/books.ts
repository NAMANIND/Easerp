import type { TenantCtx } from "../../auth/context";
import type { Tx } from "../money/posting";
import type { Book } from "./ledger";

type Reader = TenantCtx["db"] | Tx;

/** Load everything the ledger maths needs for some customers (or all when `ids` is omitted). */
export async function loadBooks(db: Reader, ids?: string[]): Promise<Book[]> {
  const customerWhere = ids ? { id: { in: ids } } : {};
  const byCustomer = ids ? { customerId: { in: ids } } : {};
  const [customers, bills, challans, payments, allocations] = await Promise.all([
    db.customer.findMany({ where: customerWhere }),
    db.bill.findMany({ where: { ...byCustomer, status: "ACTIVE" } }),
    db.challan.findMany({ where: { ...byCustomer, status: { in: ["OPEN", "PAPER_ONLY"] } } }),
    db.payment.findMany({ where: { ...byCustomer, voidedAt: null } }),
    db.paymentAllocation.findMany({ where: { payment: { voidedAt: null, ...byCustomer } }, include: { payment: { select: { customerId: true } } } }),
  ]);
  return customers.map((c) => ({
    customer: { id: c.id, name: c.name, openingBalance: c.openingBalance, creditDays: c.creditDays, createdAt: c.createdAt },
    bills: bills.filter((b) => b.customerId === c.id).map((b) => ({ id: b.id, number: b.number, date: b.date, dueDate: b.dueDate, total: b.total, createdAt: b.createdAt })),
    challans: challans.filter((x) => x.customerId === c.id).map((x) => ({ id: x.id, bookNo: x.bookNo, billNo: x.billNo, date: x.date, total: x.total, status: x.status as "OPEN" | "PAPER_ONLY", createdAt: x.createdAt })),
    payments: payments.filter((p) => p.customerId === c.id).map((p) => ({ id: p.id, date: p.date, amount: p.amount, mode: p.mode, reference: p.reference, createdAt: p.createdAt })),
    allocations: allocations.filter((a) => a.payment.customerId === c.id).map((a) => ({ paymentId: a.paymentId, billId: a.billId, challanId: a.challanId, amount: a.amount })),
  }));
}

export async function defaultCreditDays(db: Reader): Promise<number> {
  return (await db.orgSettings.findFirst({ select: { defaultCreditDays: true } }))?.defaultCreditDays ?? 15;
}
