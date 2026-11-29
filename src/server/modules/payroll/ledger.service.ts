import type { Prisma } from "@prisma/client";
import type { z } from "zod";
import { audit } from "../../audit";
import type { TenantCtx } from "../../auth/context";
import { AppError, invalidState, notFound } from "../../http/errors";
import { db } from "../../db/client";
import { postMoneyOut, voidTxn, type Tx } from "../money/posting";
import { payoutLimits, runningBalance, todayIST, toPayNow } from "./calc";
import { buildSlip } from "./slip";
import type { advanceBody, bonusBody, cashReturnedBody, correctionBody, ledgerQuery, payoutBody } from "./schemas";
import { isAdminActor, lastPayoutDate, payrollCategoryId, requireWorker, resolveAccountId } from "./shared";

const who = (ctx: TenantCtx) => ({ orgId: ctx.orgId, actorUserId: ctx.user.id, actorIsAdmin: isAdminActor(ctx) });
const money = (v: bigint) => v.toString();

// ── statement ───────────────────────────────────────────────────────────────
/** Full statement with running balance, plus the balance summary and suggested payout amounts. */
export async function getStatement(ctx: TenantCtx, workerId: string, q: z.infer<typeof ledgerQuery>) {
  await requireWorker(ctx, workerId);
  const today = todayIST();
  const dateFilter: Prisma.WorkerLedgerEntryWhereInput = {
    ...(q.from || q.to ? { date: { ...(q.from && { gte: q.from }), ...(q.to && { lte: q.to }) } } : {}),
  };
  const opening = q.from
    ? ((await ctx.db.workerLedgerEntry.aggregate({ where: { workerId, voidedAt: null, date: { lt: q.from } }, _sum: { amount: true } }))._sum.amount ?? 0n)
    : 0n;
  const rows = await ctx.db.workerLedgerEntry.findMany({
    where: { workerId, ...dateFilter },
    orderBy: [{ date: "asc" }, { createdAt: "asc" }, { id: "asc" }],
  });
  // Running balance is over the whole filtered range; a type filter is applied after so the balance stays true.
  const entries = runningBalance(rows, opening).filter((e) => !q.type || e.type === q.type);
  return { openingBalance: opening, entries, summary: await summary(ctx, workerId, today) };
}

/** balance / upcoming / toPayNow and the two suggested payout amounts. */
export async function summary(ctx: TenantCtx, workerId: string, today = todayIST()) {
  const [all, up] = await Promise.all([
    ctx.db.workerLedgerEntry.aggregate({ where: { workerId, voidedAt: null }, _sum: { amount: true } }),
    ctx.db.workerLedgerEntry.aggregate({ where: { workerId, voidedAt: null, type: "EARNING", dueOn: { gt: today } }, _sum: { amount: true } }),
  ]);
  const balance = all._sum.amount ?? 0n;
  const upcoming = up._sum.amount ?? 0n;
  const s = { balance, upcoming, toPayNow: toPayNow(balance, upcoming) };
  return { ...s, suggested: { due: payoutLimits("due", s).amount, full: payoutLimits("full", s).amount } };
}

// ── simple entries ──────────────────────────────────────────────────────────
async function simpleEntry(
  ctx: TenantCtx,
  workerId: string,
  e: { type: "BONUS" | "CASH_RETURNED" | "CORRECTION"; amount: bigint; date?: Date; note?: string; bonusKind?: "FESTIVAL" | "PERFORMANCE" | "ATTENDANCE" | "OTHER" },
) {
  await requireWorker(ctx, workerId);
  const entry = await ctx.db.workerLedgerEntry.create({
    data: { workerId, type: e.type, amount: e.amount, date: e.date ?? todayIST(), note: e.note ?? null, bonusKind: e.bonusKind ?? null, createdById: ctx.user.id } as never,
  });
  await audit({ ...who(ctx), action: `payroll.${e.type.toLowerCase()}`, entityType: "worker_ledger_entry", entityId: entry.id, after: { workerId, amount: money(e.amount), note: e.note } });
  return entry;
}

/** Next pay-slip number ("PS-0007") from the org's PAYSLIP series. Must run inside the caller's transaction. */
async function nextSlipNo(tx: Tx, orgId: string) {
  const series = await tx.numberSeries.upsert({
    where: { orgId_key: { orgId, key: "PAYSLIP" } },
    create: { orgId, key: "PAYSLIP", prefix: "PS-", padding: 4, next: 2 },
    update: { next: { increment: 1 } },
  });
  return `${series.prefix}${String(series.next - 1).padStart(series.padding, "0")}`;
}

/**
 * Bonus: extra earning. By default the money leaves when it is paid out later.
 * With `payNow` it is handed over immediately: the bonus and a payout of the same amount are written in ONE transaction
 * (one money-out, one slip), so the worker's balance is unchanged. The payout limits do not apply, because the net effect is zero.
 * Voiding the payout later leaves the bonus owed; voiding the bonus entry removes the extra earning.
 */
export async function addBonus(ctx: TenantCtx, workerId: string, i: z.infer<typeof bonusBody>) {
  if (!i.payNow) return simpleEntry(ctx, workerId, { type: "BONUS", amount: i.amount, date: i.date, note: i.note, bonusKind: i.bonusKind });

  const worker = await requireWorker(ctx, workerId);
  const settings = await ctx.db.orgSettings.findFirstOrThrow({});
  const [accountId, categoryId] = await Promise.all([resolveAccountId(ctx, i.accountId), payrollCategoryId(ctx)]);
  const date = i.date ?? todayIST();
  const previous = await lastPayoutDate(ctx, workerId);

  return ctx.db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM workers WHERE id = ${workerId} FOR UPDATE`;
    const bonus = await tx.workerLedgerEntry.create({
      data: { workerId, type: "BONUS", amount: i.amount, date, note: i.note ?? null, bonusKind: i.bonusKind, createdById: ctx.user.id } as never,
    });
    const slipNo = await nextSlipNo(tx, ctx.orgId);
    const payout = await tx.payout.create({
      data: { workerId, slipNo, amount: i.amount, mode: i.payMode ?? settings.defaultPayMode, date, periodFrom: previous, periodTo: date, note: i.note ?? "Bonus", createdById: ctx.user.id } as never,
    });
    const { txn, links } = await postMoneyOut(tx, ctx, {
      amount: i.amount, date, accountId, categoryId, source: "PAYROLL", sourceId: payout.id, note: i.note ?? `Bonus ${slipNo}`,
      counterpartyName: worker.name, counterpartyType: "worker", counterpartyId: worker.id, siteId: await siteOf(ctx, i.siteId), funds: i.funds,
    });
    await tx.payout.update({ where: { id: payout.id }, data: { txnId: txn.id } });
    const paid = await tx.workerLedgerEntry.create({
      data: { workerId, type: "PAYOUT", amount: -i.amount, date, note: i.note ?? "Bonus paid", payoutId: payout.id, txnId: txn.id, createdById: ctx.user.id } as never,
    });
    await audit({ ...who(ctx), action: "payroll.bonus", entityType: "worker_ledger_entry", entityId: bonus.id, after: { workerId, amount: money(i.amount), payNow: true, slipNo, txnId: txn.id } }, tx as never);
    return { ...bonus, payout: { ...payout, txnId: txn.id }, paidEntry: paid, links };
  });
}

/** Cash the worker handed back (reduces what they owe us). Ledger only; no money row is created. */
export const addCashReturned = (ctx: TenantCtx, workerId: string, i: z.infer<typeof cashReturnedBody>) =>
  simpleEntry(ctx, workerId, { type: "CASH_RETURNED", amount: i.amount, date: i.date, note: i.note });

/** Correction, positive (we owe more) or negative. The reason is the note. */
export const addCorrection = (ctx: TenantCtx, workerId: string, i: z.infer<typeof correctionBody>) =>
  simpleEntry(ctx, workerId, { type: "CORRECTION", amount: i.amount, date: i.date, note: i.reason });

/** The site a payment is tagged with. It must be one of this firm's sites; the worker need not be assigned to it. */
async function siteOf(ctx: TenantCtx, siteId?: string) {
  if (!siteId) return null;
  if (!(await ctx.db.site.findFirst({ where: { id: siteId }, select: { id: true } }))) throw notFound("Site");
  return siteId;
}

// ── advance ─────────────────────────────────────────────────────────────────
export async function giveAdvance(ctx: TenantCtx, workerId: string, i: z.infer<typeof advanceBody>) {
  const worker = await requireWorker(ctx, workerId);
  const [accountId, categoryId] = await Promise.all([resolveAccountId(ctx, i.accountId), payrollCategoryId(ctx)]);
  const date = i.date ?? todayIST();

  return ctx.db.$transaction(async (tx) => {
    const { txn, links } = await postMoneyOut(tx, ctx, {
      amount: i.amount, date, accountId, categoryId, source: "PAYROLL", note: i.note ?? "Advance",
      counterpartyName: worker.name, counterpartyType: "worker", counterpartyId: worker.id, siteId: await siteOf(ctx, i.siteId), funds: i.funds,
    });
    const entry = await tx.workerLedgerEntry.create({
      data: { workerId, type: "ADVANCE", amount: -i.amount, date, note: i.note ?? null, txnId: txn.id, createdById: ctx.user.id } as never,
    });
    await tx.moneyTxn.update({ where: { id: txn.id }, data: { sourceId: entry.id } });
    await audit({ ...who(ctx), action: "payroll.advance", entityType: "worker_ledger_entry", entityId: entry.id, after: { workerId, amount: money(i.amount), txnId: txn.id } }, tx as never);
    return { entry, txnId: txn.id, links };
  });
}

// ── payout ──────────────────────────────────────────────────────────────────
export async function payOut(ctx: TenantCtx, workerId: string, i: z.infer<typeof payoutBody>) {
  const worker = await requireWorker(ctx, workerId);
  if (i.mode === "custom" && !i.amount) throw new AppError("VALIDATION", "Enter an amount", { amount: "Required for a custom payout" });
  const settings = await ctx.db.orgSettings.findFirstOrThrow({});
  const [accountId, categoryId] = await Promise.all([resolveAccountId(ctx, i.accountId), payrollCategoryId(ctx)]);
  const date = i.date ?? todayIST();
  const today = todayIST();
  const previous = await lastPayoutDate(ctx, workerId);

  return ctx.db.$transaction(async (tx) => {
    // Serialise payouts for this worker so two taps cannot pay the same money twice.
    await tx.$queryRaw`SELECT id FROM workers WHERE id = ${workerId} FOR UPDATE`;
    const [all, up] = await Promise.all([
      tx.workerLedgerEntry.aggregate({ where: { workerId, voidedAt: null }, _sum: { amount: true } }),
      tx.workerLedgerEntry.aggregate({ where: { workerId, voidedAt: null, type: "EARNING", dueOn: { gt: today } }, _sum: { amount: true } }),
    ]);
    const balance = all._sum.amount ?? 0n;
    const upcoming = up._sum.amount ?? 0n;
    const { amount, max } = payoutLimits(i.mode, { balance, upcoming, toPayNow: toPayNow(balance, upcoming) }, i.amount);
    if (amount <= 0n) throw invalidState("Nothing is owed to this worker right now");
    if (amount > max) throw new AppError("OVERPAY", "That is more than the worker is owed", { amount: `At most ${max.toString()} paise` });

    const slipNo = await nextSlipNo(tx, ctx.orgId);

    const payout = await tx.payout.create({
      data: { workerId, slipNo, amount, mode: i.payMode ?? settings.defaultPayMode, date, periodFrom: previous, periodTo: date, note: i.note ?? null, createdById: ctx.user.id } as never,
    });
    const { txn, links } = await postMoneyOut(tx, ctx, {
      amount, date, accountId, categoryId, source: "PAYROLL", sourceId: payout.id, note: i.note ?? `Wages ${slipNo}`,
      counterpartyName: worker.name, counterpartyType: "worker", counterpartyId: worker.id, siteId: await siteOf(ctx, i.siteId), funds: i.funds,
    });
    await tx.payout.update({ where: { id: payout.id }, data: { txnId: txn.id } });
    const entry = await tx.workerLedgerEntry.create({
      data: { workerId, type: "PAYOUT", amount: -amount, date, note: i.note ?? null, payoutId: payout.id, txnId: txn.id, createdById: ctx.user.id } as never,
    });
    await audit({ ...who(ctx), action: "payroll.payout", entityType: "payout", entityId: payout.id, after: { workerId, slipNo, amount: money(amount), mode: i.mode } }, tx as never);
    return { payout: { ...payout, txnId: txn.id }, entry, links, balanceAfter: balance - amount };
  });
}

export async function listPayouts(ctx: TenantCtx, workerId: string) {
  await requireWorker(ctx, workerId);
  return ctx.db.payout.findMany({ where: { workerId }, orderBy: [{ date: "desc" }, { createdAt: "desc" }] });
}

/** One pay slip: the lines since the previous payout, balance before, amount paid and balance after. */
export async function getPayoutSlip(ctx: TenantCtx, payoutId: string) {
  const payout = await ctx.db.payout.findFirst({ where: { id: payoutId }, include: { worker: { select: { id: true, name: true, phone: true } } } });
  if (!payout) throw notFound("Pay slip");
  const rows = await ctx.db.workerLedgerEntry.findMany({
    where: { workerId: payout.workerId },
    orderBy: [{ date: "asc" }, { createdAt: "asc" }, { id: "asc" }],
  });
  const slip = buildSlip(rows, payoutId);
  if (!slip) throw notFound("Pay slip");
  const settings = await ctx.db.orgSettings.findFirst({});
  const org = await db.organization.findUnique({ where: { id: ctx.orgId }, select: { name: true } });
  return {
    id: payout.id,
    slipNo: payout.slipNo,
    date: payout.date,
    createdAt: payout.createdAt,
    mode: payout.mode,
    note: payout.note,
    worker: payout.worker,
    business: { name: settings?.legalName ?? org?.name ?? "", address: settings?.address ?? null, phone: settings?.phone ?? null },
    ...slip,
  };
}

// ── void ────────────────────────────────────────────────────────────────────
/** Void an advance, payout, bonus, correction or cash-returned entry. Earnings follow attendance instead. */
export async function voidEntry(ctx: TenantCtx, entryId: string, reason: string) {
  const entry = await ctx.db.workerLedgerEntry.findFirst({ where: { id: entryId } });
  if (!entry) throw notFound("Ledger entry");
  if (entry.voidedAt) throw invalidState("This entry is already deleted");
  if (entry.type === "EARNING") throw invalidState("Earnings follow attendance: edit the attendance instead");

  return ctx.db.$transaction(async (tx) => {
    const voided = await tx.workerLedgerEntry.update({ where: { id: entryId }, data: { voidedAt: new Date(), voidReason: reason, voidedById: ctx.user.id } });
    if (entry.payoutId) await tx.payout.update({ where: { id: entry.payoutId }, data: { voidedAt: new Date() } });
    if (entry.txnId) await voidTxn(tx, ctx, entry.txnId, reason);
    await audit({ ...who(ctx), action: "payroll.void", entityType: "worker_ledger_entry", entityId: entryId, before: { type: entry.type, amount: money(entry.amount) }, reason }, tx as never);
    return voided;
  });
}
