import type { Prisma } from "@prisma/client";
import type { z } from "zod";
import { audit } from "../../audit";
import type { TenantCtx } from "../../auth/context";
import { AppError, invalidState, notFound } from "../../http/errors";
import { pageArgs, paginate } from "../../http/pagination";
import { actor, assertRefs, payablePaid, rawTx, syncPayableStatus } from "./helpers";
import { ageDays, todayIST } from "./math";
import { postMoneyOut } from "./posting";
import type { createPayableBody, listPayablesQuery, payPayableBody } from "./schemas";

type PayableRow = Prisma.PayableGetPayload<{ include: { category: { select: { id: true; name: true } }; site: { select: { id: true; name: true } } } }>;

const include = { category: { select: { id: true, name: true } }, site: { select: { id: true, name: true } } } satisfies Prisma.PayableInclude;

/** paid / remaining / age / overdue for a page of payables. */
async function withBalances(ctx: TenantCtx, rows: PayableRow[]) {
  const sums = await ctx.db.moneyTxn.groupBy({ by: ["payableId"], where: { payableId: { in: rows.map((r) => r.id) }, voidedAt: null }, _sum: { amount: true } });
  const paid = new Map(sums.map((s) => [s.payableId, s._sum.amount ?? 0n]));
  const today = todayIST();
  return rows.map((r) => {
    const p = paid.get(r.id) ?? 0n;
    const remaining = r.amount - p;
    return { ...r, paid: p, remaining, ageDays: ageDays(r.billDate), overdue: r.status !== "VOID" && remaining > 0n && !!r.dueDate && r.dueDate < today };
  });
}

export async function listPayables(ctx: TenantCtx, q: z.infer<typeof listPayablesQuery>) {
  const where: Prisma.PayableWhereInput = {
    ...(q.status === "open" && { status: { in: ["OPEN", "PARTIAL"] } }),
    ...(q.status === "paid" && { status: "PAID" }),
    ...(q.q && { partyName: { contains: q.q, mode: "insensitive" } }),
  };
  const rows = await ctx.db.payable.findMany({ where, include, orderBy: [{ billDate: "asc" }, { id: "asc" }], ...pageArgs(q) });
  const page = paginate(rows, q.limit);
  return { items: await withBalances(ctx, page.items), nextCursor: page.nextCursor };
}

export async function getPayable(ctx: TenantCtx, id: string) {
  const row = await ctx.db.payable.findFirst({ where: { id }, include });
  if (!row) throw notFound("Payable");
  const [withBal] = await withBalances(ctx, [row]);
  const payments = await ctx.db.moneyTxn.findMany({
    where: { payableId: id },
    orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    select: { id: true, date: true, createdAt: true, amount: true, reference: true, note: true, voidedAt: true, account: { select: { id: true, name: true } } },
  });
  return { ...withBal!, payments };
}

/** "Pay later": records the bill. No money moves until it is paid. */
export async function createPayable(ctx: TenantCtx, input: z.infer<typeof createPayableBody>) {
  return ctx.db.$transaction(async (tx) => {
    await assertRefs(tx, { categoryId: input.categoryId, siteId: input.siteId });
    const p = await tx.payable.create({
      data: { partyName: input.partyName, amount: input.amount, billDate: input.billDate, dueDate: input.dueDate ?? null, categoryId: input.categoryId ?? null, siteId: input.siteId ?? null, attachmentId: input.attachmentId ?? null, note: input.note ?? null, createdById: ctx.user.id } as never,
    });
    await audit({ orgId: ctx.orgId, ...actor(ctx), action: "payable.create", entityType: "payable", entityId: p.id, after: { partyName: input.partyName, amount: input.amount } }, rawTx(tx));
    return p;
  });
}

/** Pay all or part of a payable. It becomes a normal expense (optionally drawn from funds). */
export async function payPayable(ctx: TenantCtx, id: string, input: z.infer<typeof payPayableBody>) {
  return ctx.db.$transaction(async (tx) => {
    // lock the row so two taps cannot both pass the remaining-balance check
    await tx.$queryRaw`SELECT id FROM payables WHERE id = ${id} AND "orgId" = ${ctx.orgId} FOR UPDATE`;
    const p = await tx.payable.findFirst({ where: { id } });
    if (!p) throw notFound("Payable");
    if (p.status === "VOID") throw invalidState("This payable was deleted");
    const remaining = p.amount - (await payablePaid(tx, id));
    if (remaining <= 0n) throw invalidState("This payable is already paid");
    if (input.amount > remaining) throw new AppError("OVERPAY", "That is more than what is still owed", { amount: "Too high" });

    await assertRefs(tx, { accountId: input.accountId });
    const { txn, links } = await postMoneyOut(tx, ctx, {
      amount: input.amount,
      date: input.date,
      accountId: input.accountId,
      categoryId: p.categoryId,
      siteId: p.siteId,
      counterpartyName: p.partyName,
      counterpartyType: "supplier",
      reference: input.reference,
      note: input.note,
      source: "PAYABLE",
      sourceId: p.id,
      payableId: p.id,
      funds: input.funds,
    });
    const updated = await syncPayableStatus(tx, id);
    await audit({ orgId: ctx.orgId, ...actor(ctx), action: "payable.pay", entityType: "payable", entityId: id, after: { amount: input.amount, txnId: txn.id, status: updated?.status } }, rawTx(tx));
    return { payment: txn, links, payable: { id, status: updated?.status, remaining: remaining - input.amount } };
  });
}

export async function voidPayable(ctx: TenantCtx, id: string, reason: string) {
  return ctx.db.$transaction(async (tx) => {
    const p = await tx.payable.findFirst({ where: { id } });
    if (!p) throw notFound("Payable");
    if (p.status === "VOID") return p;
    if ((await payablePaid(tx, id)) > 0n) throw invalidState("Delete its payments first");
    const updated = await tx.payable.update({ where: { id }, data: { status: "VOID", voidedAt: new Date() } });
    await audit({ orgId: ctx.orgId, ...actor(ctx), action: "payable.void", entityType: "payable", entityId: id, reason }, rawTx(tx));
    return updated;
  });
}

