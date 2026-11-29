import type { Prisma } from "@prisma/client";
import type { z } from "zod";
import { audit } from "../../audit";
import type { TenantCtx } from "../../auth/context";
import { AppError, invalidState, notFound } from "../../http/errors";
import { pageArgs, paginate } from "../../http/pagination";
import { actor, assertRefs, rawTx, reader, spentByParent, syncPayableStatus, tracedByChild } from "./helpers";
import { canEditAmount, fundPosition, tracedStatus } from "./math";
import { fundRemaining, fundsWithBalance, postMoneyIn, postMoneyOut, postTransfer, voidTxn } from "./posting";
import type { createSplitTxnBody, createTransferBody, createTxnBody, listTxnsQuery, updateTxnBody } from "./schemas";

const CANDIDATE_CAP = 5000;

const rowInclude = {
  account: { select: { id: true, name: true } },
  toAccount: { select: { id: true, name: true } },
  category: { select: { id: true, name: true } },
  site: { select: { id: true, name: true } },
  contract: { select: { id: true, name: true } },
  fund: { select: { id: true, name: true, type: true, contractId: true, finishedAt: true } },
} satisfies Prisma.MoneyTxnInclude;

type Row = Prisma.MoneyTxnGetPayload<{ include: typeof rowInclude }>;

/** Add the derived numbers every list row needs: how much of an expense is traced, how much of a fund is left. */
async function withDerived(ctx: TenantCtx, rows: Row[]) {
  const tx = reader(ctx);
  const [traced, spent] = await Promise.all([
    tracedByChild(tx, rows.filter((r) => r.direction === "OUT").map((r) => r.id)),
    spentByParent(tx, rows.filter((r) => r.fund).map((r) => r.id)),
  ]);
  return rows.map((r) => {
    if (r.direction === "OUT") {
      const t = traced.get(r.id) ?? 0n;
      return { ...r, derived: { traced: t, tracedStatus: tracedStatus(r.amount, t) } };
    }
    if (r.fund) {
      const s = spent.get(r.id) ?? 0n;
      const pos = fundPosition(r.amount, s);
      return { ...r, derived: { spent: s, remaining: pos.remaining, finished: pos.finished } };
    }
    return { ...r, derived: null };
  });
}

export async function listTxns(ctx: TenantCtx, q: z.infer<typeof listTxnsQuery>) {
  const and: Prisma.MoneyTxnWhereInput[] = [];
  if (q.direction) and.push({ direction: q.direction });
  if (q.from || q.to) and.push({ date: { ...(q.from && { gte: q.from }), ...(q.to && { lte: q.to }) } });
  if (q.categoryId) and.push({ categoryId: q.categoryId });
  if (q.siteId) and.push({ siteId: q.siteId });
  if (q.contractId) and.push({ contractId: q.contractId });
  if (q.accountId) and.push({ OR: [{ accountId: q.accountId }, { toAccountId: q.accountId }] });
  if (q.q) {
    const c = { contains: q.q, mode: "insensitive" as const };
    and.push({ OR: [{ counterpartyName: c }, { note: c }, { reference: c }] });
  }
  if (q.voided === "exclude") and.push({ voidedAt: null });
  if (q.voided === "only") and.push({ voidedAt: { not: null } });

  // chips: the money-out ones look at how much funds cover each expense; the money-in one at fund balance
  if (q.chip === "untraced") {
    and.push({ direction: "OUT", voidedAt: null, asChild: { none: { voidedAt: null, linkType: { tracksAmount: true } } } });
  } else if (q.chip === "traced" || q.chip === "partly") {
    and.push({ direction: "OUT", voidedAt: null });
    const candidates = await ctx.db.moneyTxn.findMany({ where: { AND: and }, select: { id: true, amount: true }, take: CANDIDATE_CAP });
    const traced = await tracedByChild(reader(ctx), candidates.map((c) => c.id));
    const want = q.chip === "traced" ? "TRACED" : "PARTLY";
    and.push({ id: { in: candidates.filter((c) => tracedStatus(c.amount, traced.get(c.id) ?? 0n) === want).map((c) => c.id) } });
  } else if (q.chip === "balance_left") {
    const open = await fundsWithBalance(reader(ctx), { contractId: q.contractId });
    and.push({ direction: "IN", voidedAt: null, id: { in: open.filter((f) => f.remaining > 0n).map((f) => f.fundTxnId) } });
  }

  const rows = await ctx.db.moneyTxn.findMany({
    where: { AND: and },
    orderBy: [{ date: "desc" }, { createdAt: "desc" }, { id: "desc" }],
    include: rowInclude,
    ...pageArgs(q),
  });
  const page = paginate(rows, q.limit);
  return { items: await withDerived(ctx, page.items), nextCursor: page.nextCursor };
}

export async function getTxn(ctx: TenantCtx, id: string) {
  const txn = await ctx.db.moneyTxn.findFirst({
    where: { id },
    include: {
      ...rowInclude,
      payable: { select: { id: true, partyName: true, amount: true, status: true } },
      asChild: { include: { parent: { select: { id: true, amount: true, date: true, counterpartyName: true, fund: { select: { id: true, name: true } } } }, linkType: true }, orderBy: { createdAt: "asc" } },
      asParent: { include: { child: { select: { id: true, amount: true, date: true, counterpartyName: true, note: true, voidedAt: true } }, linkType: true }, orderBy: { createdAt: "asc" } },
    },
  });
  if (!txn) throw notFound("Transaction");
  const [derived] = await withDerived(ctx, [txn]);
  // the other parts of a payment that was taken from several accounts
  const group = txn.groupId
    ? await ctx.db.moneyTxn.findMany({ where: { groupId: txn.groupId, id: { not: id } }, select: { id: true, amount: true, voidedAt: true, account: { select: { id: true, name: true } } }, orderBy: { createdAt: "asc" } })
    : [];
  return { ...txn, derived: derived!.derived, group };
}

/** Manual money in (creates a Fund) or money out (optionally paid from funds). */
export async function createTxn(ctx: TenantCtx, input: z.infer<typeof createTxnBody>) {
  ctx.require(input.direction === "IN" ? "money:receive" : "money:add");

  return ctx.db.$transaction(async (tx) => {
    await assertRefs(tx, { accountId: input.accountId, categoryId: input.categoryId, siteId: input.siteId, contractId: input.contractId });
    const common = {
      amount: input.amount,
      date: input.date,
      accountId: input.accountId,
      categoryId: input.categoryId,
      siteId: input.siteId,
      contractId: input.contractId,
      counterpartyName: input.counterpartyName,
      counterpartyType: input.counterpartyType,
      counterpartyId: input.counterpartyId,
      reference: input.reference,
      note: input.note,
      attachmentId: input.attachmentId,
    };

    if (input.direction === "IN") {
      const { txn, fund } = await postMoneyIn(tx, ctx, { ...common, fundType: input.fundType, fundName: input.fundName });
      await audit({ orgId: ctx.orgId, ...actor(ctx), action: "txn.in", entityType: "money_txn", entityId: txn.id, after: { amount: txn.amount, fundType: input.fundType } }, rawTx(tx));
      return { ...txn, fund, paidFrom: [] };
    }

    const { txn, links } = await postMoneyOut(tx, ctx, { ...common, funds: input.funds });
    // what the done screen shows: "₹50,000 from Gupta Associates · ₹70,000 left"
    const paidFrom = [];
    for (const l of links) {
      const f = await tx.fund.findFirst({ where: { txnId: l.fundTxnId }, select: { id: true, name: true, txn: { select: { counterpartyName: true } } } });
      paidFrom.push({ fundTxnId: l.fundTxnId, fundId: f?.id, name: f?.name ?? f?.txn.counterpartyName ?? null, amount: l.amount, remaining: await fundRemaining(tx, l.fundTxnId) });
    }
    const traced = links.reduce((s, l) => s + l.amount, 0n);
    await audit({ orgId: ctx.orgId, ...actor(ctx), action: "txn.out", entityType: "money_txn", entityId: txn.id, after: { amount: txn.amount, categoryId: input.categoryId, tracedFrom: links } }, rawTx(tx));
    return { ...txn, paidFrom, derived: { traced, tracedStatus: tracedStatus(txn.amount, traced) } };
  });
}

/**
 * One payment taken from several accounts (cash + bank...). Saved as one entry per account, tied together by a
 * shared groupId so it reads as a single payment but each account's balance and each fund trace is exact.
 */
export async function createSplitTxn(ctx: TenantCtx, input: z.infer<typeof createSplitTxnBody>) {
  ctx.require("money:add");
  if (new Set(input.legs.map((l) => l.accountId)).size !== input.legs.length) {
    throw new AppError("VALIDATION", "Each account can appear only once", { legs: "Each account can appear only once" });
  }
  return ctx.db.$transaction(async (tx) => {
    await assertRefs(tx, { categoryId: input.categoryId, siteId: input.siteId, contractId: input.contractId });
    const groupId = input.legs.length > 1 ? `grp_${crypto.randomUUID()}` : null;
    const out = [];
    for (const leg of input.legs) {
      await assertRefs(tx, { accountId: leg.accountId });
      const { txn, links } = await postMoneyOut(tx, ctx, {
        amount: leg.amount, date: input.date, accountId: leg.accountId, categoryId: input.categoryId, siteId: input.siteId, contractId: input.contractId,
        counterpartyName: input.counterpartyName, counterpartyType: input.counterpartyType, counterpartyId: input.counterpartyId,
        reference: input.reference, note: input.note, attachmentId: input.attachmentId, groupId, funds: leg.funds,
      });
      const traced = links.reduce((s, l) => s + l.amount, 0n);
      await audit({ orgId: ctx.orgId, ...actor(ctx), action: "txn.out", entityType: "money_txn", entityId: txn.id, after: { amount: txn.amount, groupId, accountId: leg.accountId, tracedFrom: links } }, rawTx(tx));
      out.push({ ...txn, derived: { traced, tracedStatus: tracedStatus(txn.amount, traced) } });
    }
    return { id: out[0]!.id, groupId, txns: out };
  });
}

export async function createTransfer(ctx: TenantCtx, input: z.infer<typeof createTransferBody>) {
  return ctx.db.$transaction(async (tx) => {
    await assertRefs(tx, { accountId: input.fromAccountId, toAccountId: input.toAccountId });
    const txn = await postTransfer(tx, ctx, input);
    await audit({ orgId: ctx.orgId, ...actor(ctx), action: "txn.transfer", entityType: "money_txn", entityId: txn.id, after: { amount: input.amount, from: input.fromAccountId, to: input.toAccountId } }, rawTx(tx));
    return txn;
  });
}

/**
 * Void with a reason. Its links are voided too (funds reopen). Rows created by Payroll or Billing must be
 * voided from there so the worker / customer ledgers stay correct.
 */
export async function voidTxnById(ctx: TenantCtx, id: string, reason: string) {
  return ctx.db.$transaction(async (tx) => {
    const t = await tx.moneyTxn.findFirst({ where: { id } });
    if (!t) throw notFound("Transaction");
    if (t.voidedAt) return t;
    if (t.source === "PAYROLL" || t.source === "BILLING") {
      throw invalidState(`This entry was created by ${t.source === "PAYROLL" ? "Payroll" : "Billing"}. Delete it there so the ledger stays correct.`);
    }
    // A payment taken from several accounts is one payment: voiding any part voids all of it.
    const siblings = t.groupId ? await tx.moneyTxn.findMany({ where: { groupId: t.groupId, voidedAt: null, id: { not: id } } }) : [];
    for (const sib of siblings) await voidTxn(tx, ctx, sib.id, reason);
    const voided = await voidTxn(tx, ctx, id, reason);
    if (t.payableId) await syncPayableStatus(tx, t.payableId);
    await audit({ orgId: ctx.orgId, ...actor(ctx), action: "txn.void", entityType: "money_txn", entityId: id, before: { amount: t.amount, direction: t.direction }, reason }, rawTx(tx));
    return voided;
  });
}

/**
 * Edit the details of an entry that nothing depends on. Note, category, paid to, site, reference and date can
 * change on a manual entry; the amount only while it has no links. Payroll / Billing rows allow a note only.
 */
export async function updateTxn(ctx: TenantCtx, id: string, input: z.infer<typeof updateTxnBody>) {
  return ctx.db.$transaction(async (tx) => {
    const t = await tx.moneyTxn.findFirst({ where: { id } });
    if (!t) throw notFound("Transaction");
    if (t.voidedAt) throw invalidState("A deleted entry cannot be edited");
    ctx.require(t.direction === "IN" ? "money:receive" : t.direction === "OUT" ? "money:add" : "money:transfer");

    const keys = Object.keys(input);
    if (t.source === "PAYROLL" || t.source === "BILLING") {
      if (keys.some((k) => k !== "note")) throw invalidState(`This entry was created by ${t.source === "PAYROLL" ? "Payroll" : "Billing"}. Only its note can change here.`);
    }
    if (t.direction === "TRANSFER" && keys.some((k) => k !== "note" && k !== "date")) throw invalidState("A transfer only has a note and a date to change");

    if (input.amount !== undefined && input.amount !== t.amount) {
      const linkCount = await tx.txnLink.count({ where: { voidedAt: null, OR: [{ parentTxnId: id }, { childTxnId: id }] } });
      if (!canEditAmount({ source: t.source, linkCount, payableId: t.payableId })) {
        throw invalidState("The amount can only change while nothing is linked to this entry. Delete it and enter it again instead.");
      }
    }
    await assertRefs(tx, { categoryId: input.categoryId, siteId: input.siteId });

    const data = Object.fromEntries(Object.entries(input).filter(([, v]) => v !== undefined));
    const updated = await tx.moneyTxn.update({ where: { id }, data });
    await audit(
      { orgId: ctx.orgId, ...actor(ctx), action: "txn.update", entityType: "money_txn", entityId: id,
        before: { amount: t.amount, note: t.note, categoryId: t.categoryId, siteId: t.siteId, counterpartyName: t.counterpartyName, date: t.date }, after: data },
      rawTx(tx),
    );
    return updated;
  });
}
