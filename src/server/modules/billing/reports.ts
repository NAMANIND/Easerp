import type { z } from "zod";
import type { TenantCtx } from "../../auth/context";
import { defaultCreditDays, loadBooks } from "./books";
import { addToBucket, buildStatement, emptyAging } from "./ledger";
import { salesByCustomer, topItems } from "./report-math";
import type { reportQuery, summaryQuery } from "./schemas";

async function allStatements(ctx: TenantCtx) {
  const [books, days] = await Promise.all([loadBooks(ctx.db), defaultCreditDays(ctx.db)]);
  const today = new Date();
  return books.map((b) => ({ name: b.customer.name, s: buildStatement(b, days, today) }));
}

/** GET /billing/aging: org-wide buckets plus one row per customer with outstanding dues. */
export async function agingReport(ctx: TenantCtx) {
  const all = await allStatements(ctx);
  const totals = emptyAging();
  const customers = all
    .filter(({ s }) => s.docs.some((d) => d.outstanding > 0n))
    .map(({ name, s }) => {
      for (const d of s.docs) if (d.outstanding > 0n) addToBucket(totals, d.daysOverdue, d.outstanding);
      return { customerId: s.customerId, name, ...s.aging, total: s.aging.notDue + s.aging.d1to15 + s.aging.d16to30 + s.aging.d30plus };
    })
    .sort((a, b) => (b.total > a.total ? 1 : b.total < a.total ? -1 : 0));
  return { totals: { ...totals, total: totals.notDue + totals.d1to15 + totals.d16to30 + totals.d30plus }, customers };
}

/** GET /billing/summary: sales, collected, outstanding for a period (default: this month). */
export async function summaryReport(ctx: TenantCtx, q: z.infer<typeof summaryQuery>) {
  const now = new Date();
  const from = q.from ?? new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const to = q.to ?? now;
  const [bills, payments, all] = await Promise.all([
    ctx.db.bill.aggregate({ where: { status: "ACTIVE", date: { gte: from, lte: to } }, _sum: { total: true, taxableValue: true, cgst: true, sgst: true, igst: true }, _count: true }),
    ctx.db.payment.aggregate({ where: { voidedAt: null, date: { gte: from, lte: to } }, _sum: { amount: true }, _count: true }),
    allStatements(ctx),
  ]);
  const sum = (f: (s: (typeof all)[number]["s"]) => bigint) => all.reduce((t, x) => t + f(x.s), 0n);
  return {
    period: { from, to },
    sales: { total: bills._sum.total ?? 0n, taxable: bills._sum.taxableValue ?? 0n, gst: (bills._sum.cgst ?? 0n) + (bills._sum.sgst ?? 0n) + (bills._sum.igst ?? 0n), bills: bills._count },
    collected: { total: payments._sum.amount ?? 0n, payments: payments._count },
    outstanding: sum((s) => (s.balance > 0n ? s.balance : 0n)),
    advanceCredit: sum((s) => s.credit),
    overdue: sum((s) => s.overdueTotal),
    unbilledChallans: { total: sum((s) => s.unbilledTotal), count: all.reduce((t, x) => t + x.s.unbilledCount, 0) },
    customersWithDues: all.filter((x) => x.s.balance > 0n).length,
  };
}

/** GET /billing/report: everything the Billing report screen shows for a period (default: this month). */
export async function billingReport(ctx: TenantCtx, q: z.infer<typeof reportQuery>) {
  const now = new Date();
  const from = q.from ?? new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const to = q.to ?? now;
  const range = { gte: from, lte: to };
  const [bills, items, payments, summary, aging] = await Promise.all([
    ctx.db.bill.findMany({ where: { status: "ACTIVE", date: range }, select: { customerId: true, total: true, taxableValue: true, cgst: true, sgst: true, igst: true, customer: { select: { name: true } } } }),
    ctx.db.billItem.findMany({ where: { bill: { status: "ACTIVE", date: range } }, select: { description: true, qty: true, amount: true } }),
    ctx.db.payment.aggregate({ where: { voidedAt: null, date: range }, _sum: { amount: true }, _count: true }),
    summaryReport(ctx, {}),
    agingReport(ctx),
  ]);
  const sum = (f: (b: (typeof bills)[number]) => bigint) => bills.reduce((t, b) => t + f(b), 0n);
  const cgst = sum((b) => b.cgst), sgst = sum((b) => b.sgst), igst = sum((b) => b.igst);
  return {
    period: { from, to },
    sales: { total: sum((b) => b.total), taxable: sum((b) => b.taxableValue), gst: cgst + sgst + igst, bills: bills.length },
    gst: { cgst, sgst, igst },
    collected: { total: payments._sum.amount ?? 0n, payments: payments._count },
    outstanding: summary.outstanding,
    overdue: summary.overdue,
    byCustomer: salesByCustomer(bills.map((b) => ({ customerId: b.customerId, name: b.customer.name, total: b.total }))),
    topItems: topItems(items.map((i) => ({ description: i.description, qty: i.qty.toString(), amount: i.amount }))),
    aging: aging.totals,
  };
}
