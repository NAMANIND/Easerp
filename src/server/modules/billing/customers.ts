import type { Prisma } from "@prisma/client";
import type { z } from "zod";
import { audit } from "../../audit";
import type { TenantCtx } from "../../auth/context";
import { AppError, notFound } from "../../http/errors";
import { paginate } from "../../http/pagination";
import { checkGstin } from "../../../shared/gst";
import { defaultCreditDays, loadBooks } from "./books";
import { buildStatement } from "./ledger";
import type { createCustomerBody, listCustomersQuery, statementQuery, updateCustomerBody } from "./schemas";

const summarize = (s: ReturnType<typeof buildStatement>) => ({
  balance: s.balance, credit: s.credit, unbilledTotal: s.unbilledTotal, unbilledCount: s.unbilledCount, overdueTotal: s.overdueTotal, aging: s.aging,
});

/** Validate GSTIN if given and fill state code / PAN from it. */
function withGstinDetails<T extends { gstin?: string | null; stateCode?: string | null; pan?: string | null }>(input: T): T {
  if (!input.gstin) return input;
  const c = checkGstin(input.gstin);
  if (!c.valid) throw new AppError("VALIDATION", "GSTIN is not valid", { gstin: c.reason });
  return { ...input, stateCode: input.stateCode ?? c.stateCode, pan: input.pan ?? c.pan };
}

export async function listCustomers(ctx: TenantCtx, q: z.infer<typeof listCustomersQuery>) {
  const where: Prisma.CustomerWhereInput = {
    ...(q.active ? { active: q.active === "true" } : {}),
    ...(q.q ? { OR: [{ name: { contains: q.q, mode: "insensitive" } }, { phone: { contains: q.q } }] } : {}),
  };
  const customers = await ctx.db.customer.findMany({ where, orderBy: [{ name: "asc" }, { id: "asc" }] });
  const [books, days] = await Promise.all([loadBooks(ctx.db, customers.map((c) => c.id)), defaultCreditDays(ctx.db)]);
  const today = new Date();
  const sums = new Map(books.map((b) => [b.customer.id, summarize(buildStatement(b, days, today))]));

  let rows = customers.map((c) => ({ ...c, ...sums.get(c.id)! }));
  if (q.filter === "dues") rows = rows.filter((r) => r.balance > 0n);
  if (q.filter === "overdue") rows = rows.filter((r) => r.overdueTotal > 0n);
  if (q.filter === "unbilled") rows = rows.filter((r) => r.unbilledCount > 0);

  const start = q.cursor ? rows.findIndex((r) => r.id === q.cursor) + 1 : 0;
  return paginate(rows.slice(start, start + q.limit + 1), q.limit);
}

export async function getCustomer(ctx: TenantCtx, id: string) {
  const customer = await ctx.db.customer.findFirst({ where: { id } });
  if (!customer) throw notFound("Customer");
  const [books, days] = await Promise.all([loadBooks(ctx.db, [id]), defaultCreditDays(ctx.db)]);
  const s = buildStatement(books[0]!, days, new Date());
  const [challans, bills, payments] = await Promise.all([
    ctx.db.challan.count({ where: { customerId: id, status: { not: "VOID" } } }),
    ctx.db.bill.count({ where: { customerId: id, status: "ACTIVE" } }),
    ctx.db.payment.count({ where: { customerId: id, voidedAt: null } }),
  ]);
  return { ...customer, ...summarize(s), counts: { challans, bills, payments } };
}

export async function createCustomer(ctx: TenantCtx, input: z.infer<typeof createCustomerBody>) {
  const data = withGstinDetails(input);
  const customer = await ctx.db.customer.create({ data: data as never });
  await audit({ orgId: ctx.orgId, actorUserId: ctx.user.id, actorIsAdmin: ctx.actingAdminId !== null, action: "customer.create", entityType: "customer", entityId: customer.id, after: data });
  return customer;
}

export async function updateCustomer(ctx: TenantCtx, id: string, input: z.infer<typeof updateCustomerBody>) {
  const before = await ctx.db.customer.findFirst({ where: { id } });
  if (!before) throw notFound("Customer");
  const data = withGstinDetails(input);
  const customer = await ctx.db.customer.update({ where: { id }, data: data as never });
  await audit({ orgId: ctx.orgId, actorUserId: ctx.user.id, actorIsAdmin: ctx.actingAdminId !== null, action: "customer.update", entityType: "customer", entityId: id, before, after: data });
  return customer;
}

export async function customerStatement(ctx: TenantCtx, id: string, q: z.infer<typeof statementQuery>) {
  const customer = await ctx.db.customer.findFirst({ where: { id }, select: { id: true, name: true, phone: true, gstin: true } });
  if (!customer) throw notFound("Customer");
  const [books, days] = await Promise.all([loadBooks(ctx.db, [id]), defaultCreditDays(ctx.db)]);
  const s = buildStatement(books[0]!, days, new Date());
  const from = q.from;
  const opening = from ? (s.entries.filter((e) => e.date < from).at(-1)?.balance ?? 0n) : 0n;
  return {
    customer,
    ...summarize(s),
    openingBalance: opening,
    entries: from ? s.entries.filter((e) => e.date >= from) : s.entries,
    documents: s.docs,
  };
}

/** Last rate used for each item name with this customer (challans and bills), newest first. */
export async function lastRates(ctx: TenantCtx, customerId: string) {
  if (!(await ctx.db.customer.findFirst({ where: { id: customerId }, select: { id: true } }))) throw notFound("Customer");
  const rows = await ctx.db.challanItem.findMany({
    where: { challan: { customerId, status: { not: "VOID" } } },
    orderBy: { challan: { date: "desc" } },
    take: 300,
    select: { name: true, unit: true, rate: true },
  });
  const seen = new Map<string, { name: string; unit: string; rate: bigint }>();
  for (const r of rows) if (!seen.has(r.name.toLowerCase())) seen.set(r.name.toLowerCase(), r);
  return [...seen.values()];
}

/**
 * Remove a customer that was only ever a mistake. A customer with ANY record (even deleted bills or payments) or an
 * opening balance keeps its history, so it cannot be erased: archive it instead (hidden from pickers, history intact).
 */
export async function deleteCustomer(ctx: TenantCtx, id: string) {
  const c = await ctx.db.customer.findFirst({ where: { id } });
  if (!c) throw notFound("Customer");
  const [bills, challans, payments, contracts] = await Promise.all([
    ctx.db.bill.count({ where: { customerId: id } }),
    ctx.db.challan.count({ where: { customerId: id } }),
    ctx.db.payment.count({ where: { customerId: id } }),
    ctx.db.contract.count({ where: { customerId: id } }),
  ]);
  if (bills + challans + payments + contracts > 0 || c.openingBalance !== 0n) {
    throw new AppError("INVALID_STATE", `${c.name} has bills, payments or other records, so it cannot be deleted. Archive it instead. Its history stays and it is hidden from new bills.`);
  }
  await ctx.db.customer.delete({ where: { id } });
  await audit({ orgId: ctx.orgId, actorUserId: ctx.user.id, actorIsAdmin: ctx.actingAdminId !== null, action: "customer.delete", entityType: "customer", entityId: id, before: c });
  return { done: true };
}
