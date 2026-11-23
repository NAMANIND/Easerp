/**
 * The ONLY place money rows are created. Payroll, Billing and Money services all call these functions,
 * so every rupee that moves is one MoneyTxn, funds stay consistent, and nobody re-implements allocation.
 *
 * Always call inside `ctx.db.$transaction(async (tx) => ...)` and pass `tx` through.
 */
import type { FundType, TxnSource } from "@prisma/client";
import type { TenantCtx } from "../../auth/context";
import type { TenantDb } from "../../db/tenant";
import { AppError, notFound } from "../../http/errors";

export type Tx = Parameters<Parameters<TenantDb["$transaction"]>[0]>[0];

export const PAID_FROM = "Paid from";

import { spillAcrossFunds, type FundBalance } from "@/shared/funds";
export { spillAcrossFunds };
export type { FundBalance };

// ── queries ─────────────────────────────────────────────────────────────────
/** Remaining balance of each fund (money-in txn) that still has money, oldest first. */
export async function fundsWithBalance(tx: Tx, opts: { contractId?: string | null; accountId?: string } = {}): Promise<FundBalance[]> {
  const funds = await tx.fund.findMany({
    where: { finishedAt: null, txn: { voidedAt: null, ...(opts.accountId ? { accountId: opts.accountId } : {}) }, ...(opts.contractId ? { contractId: opts.contractId } : {}) },
    include: { txn: { select: { id: true, amount: true, date: true, createdAt: true } } },
  });
  funds.sort((a, b) => +a.txn.date - +b.txn.date || +a.txn.createdAt - +b.txn.createdAt);
  const used = await tx.txnLink.groupBy({
    by: ["parentTxnId"],
    where: { voidedAt: null, parentTxnId: { in: funds.map((f) => f.txnId) }, linkType: { tracksAmount: true } },
    _sum: { amount: true },
  });
  const usedBy = new Map(used.map((u) => [u.parentTxnId, u._sum.amount ?? 0n]));
  return funds.map((f) => ({ fundTxnId: f.txnId, remaining: f.txn.amount - (usedBy.get(f.txnId) ?? 0n) }));
}

export async function fundRemaining(tx: Tx, fundTxnId: string): Promise<bigint> {
  const txn = await tx.moneyTxn.findFirst({ where: { id: fundTxnId, direction: "IN", fund: { isNot: null } } });
  if (!txn) throw notFound("Fund");
  const used = await tx.txnLink.aggregate({
    where: { parentTxnId: fundTxnId, voidedAt: null, linkType: { tracksAmount: true } },
    _sum: { amount: true },
  });
  return txn.amount - (used._sum.amount ?? 0n);
}

// ── posting ─────────────────────────────────────────────────────────────────
interface Common {
  amount: bigint;
  date: Date;
  accountId: string;
  categoryId?: string | null;
  siteId?: string | null;
  contractId?: string | null;
  counterpartyName?: string | null;
  counterpartyType?: "worker" | "customer" | "supplier" | null;
  counterpartyId?: string | null;
  reference?: string | null;
  note?: string | null;
  attachmentId?: string | null;
  source?: TxnSource;
  sourceId?: string | null;
  /** Ties entries saved together as one payment from several accounts. */
  groupId?: string | null;
}

function assertPositive(amount: bigint) {
  if (amount <= 0n) throw new AppError("VALIDATION", "Amount must be greater than zero", { amount: "Must be greater than zero" });
}

/** Money in. Always creates a Fund (named "Instalment N" when the contract already has funds). */
export async function postMoneyIn(tx: Tx, ctx: TenantCtx, input: Common & { fundType: FundType; fundName?: string | null }) {
  assertPositive(input.amount);
  const txn = await tx.moneyTxn.create({
    data: { ...base(ctx, input), direction: "IN" } as never,
  });
  let name = input.fundName ?? null;
  if (!name && input.contractId) {
    const n = await tx.fund.count({ where: { contractId: input.contractId } });
    if (n > 0) name = `Instalment ${n + 1}`;
  }
  const fund = await tx.fund.create({ data: { txnId: txn.id, name, type: input.fundType, contractId: input.contractId ?? null } as never });
  return { txn, fund };
}

/**
 * Money out. `funds`:
 *  - "auto"  (default) oldest funds with balance are used first, spilling into the next
 *  - "none"  paid from general funds (no links)
 *  - [{ fundTxnId, amount }]  explicit split chosen by the user
 */
export async function postMoneyOut(
  tx: Tx,
  ctx: TenantCtx,
  input: Common & { payableId?: string | null; funds?: "auto" | "none" | { fundTxnId: string; amount: bigint }[] },
) {
  assertPositive(input.amount);
  const txn = await tx.moneyTxn.create({
    data: { ...base(ctx, input), direction: "OUT", payableId: input.payableId ?? null } as never,
  });

  const mode = input.funds ?? "auto";
  let parts: { fundTxnId: string; amount: bigint }[] = [];
  if (mode === "auto") {
    // Only funds held in the account being paid from: money can't be traced to a fund that sits in another account.
    parts = spillAcrossFunds(input.amount, await fundsWithBalance(tx, { contractId: input.contractId, accountId: input.accountId })).parts;
  } else if (mode !== "none") {
    const total = mode.reduce((s, p) => s + p.amount, 0n);
    if (total > input.amount) throw new AppError("FUND_EXHAUSTED", "Funds picked add up to more than the amount");
    for (const p of mode) {
      assertPositive(p.amount);
      const held = await tx.moneyTxn.findFirst({ where: { id: p.fundTxnId }, select: { accountId: true, account: { select: { name: true } } } });
      if (held && held.accountId !== input.accountId) throw new AppError("VALIDATION", `That fund is held in ${held.account.name}, so it can only pay from ${held.account.name}`, { funds: "A fund can only pay from the account that holds it" });
      if ((await fundRemaining(tx, p.fundTxnId)) < p.amount) throw new AppError("FUND_EXHAUSTED", "A chosen fund does not have enough left");
    }
    parts = mode;
  }

  if (parts.length) {
    const linkType = await tx.linkType.findFirst({ where: { name: PAID_FROM, isSystem: true } });
    if (!linkType) throw new AppError("INTERNAL", "Missing 'Paid from' link type");
    for (const p of parts) {
      await tx.txnLink.create({ data: { parentTxnId: p.fundTxnId, childTxnId: txn.id, linkTypeId: linkType.id, amount: p.amount, createdById: ctx.user.id } as never });
      if ((await fundRemaining(tx, p.fundTxnId)) === 0n) await tx.fund.updateMany({ where: { txnId: p.fundTxnId }, data: { finishedAt: new Date() } });
    }
  }
  return { txn, links: parts };
}

/** Void a transaction: ignored by every balance; its links are voided too; emptied funds reopen. */
export async function voidTxn(tx: Tx, ctx: TenantCtx, txnId: string, reason: string) {
  const txn = await tx.moneyTxn.findFirst({ where: { id: txnId } });
  if (!txn) throw notFound("Transaction");
  if (txn.voidedAt) return txn;
  const now = new Date();
  const links = await tx.txnLink.findMany({ where: { voidedAt: null, OR: [{ parentTxnId: txnId }, { childTxnId: txnId }] } });
  await tx.txnLink.updateMany({ where: { id: { in: links.map((l) => l.id) } }, data: { voidedAt: now } });
  const reopen = [...new Set(links.map((l) => l.parentTxnId))].filter((id) => id !== txnId);
  if (reopen.length) await tx.fund.updateMany({ where: { txnId: { in: reopen } }, data: { finishedAt: null } });
  return tx.moneyTxn.update({ where: { id: txnId }, data: { voidedAt: now, voidReason: reason, voidedById: ctx.user.id } });
}

const base = (ctx: TenantCtx, i: Common) => ({
  amount: i.amount,
  date: i.date,
  accountId: i.accountId,
  categoryId: i.categoryId ?? null,
  siteId: i.siteId ?? null,
  contractId: i.contractId ?? null,
  counterpartyName: i.counterpartyName ?? null,
  counterpartyType: i.counterpartyType ?? null,
  counterpartyId: i.counterpartyId ?? null,
  reference: i.reference ?? null,
  note: i.note ?? null,
  attachmentId: i.attachmentId ?? null,
  source: i.source ?? "MANUAL",
  sourceId: i.sourceId ?? null,
  groupId: i.groupId ?? null,
  createdById: ctx.user.id,
});

/** Cash <-> bank move. Not income or expense; funds are unaffected. */
export async function postTransfer(
  tx: Tx,
  ctx: TenantCtx,
  input: { amount: bigint; date: Date; fromAccountId: string; toAccountId: string; note?: string | null },
) {
  assertPositive(input.amount);
  if (input.fromAccountId === input.toAccountId) {
    throw new AppError("VALIDATION", "Pick two different accounts", { toAccountId: "Must differ from the source account" });
  }
  return tx.moneyTxn.create({
    data: {
      direction: "TRANSFER",
      amount: input.amount,
      date: input.date,
      accountId: input.fromAccountId,
      toAccountId: input.toAccountId,
      note: input.note ?? null,
      source: "TRANSFER",
      createdById: ctx.user.id,
    } as never,
  });
}
