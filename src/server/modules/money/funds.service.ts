import type { Prisma } from "@prisma/client";
import type { z } from "zod";
import { audit } from "../../audit";
import type { TenantCtx } from "../../auth/context";
import { notFound } from "../../http/errors";
import { pageArgs, paginate } from "../../http/pagination";
import { actor, assertRefs, rawTx, reader, spentByParent } from "./helpers";
import { fundPosition } from "./math";
import type { listFundsQuery, updateFundBody } from "./schemas";

const include = {
  txn: { select: { id: true, amount: true, date: true, createdAt: true, counterpartyName: true, reference: true, note: true, voidedAt: true, account: { select: { id: true, name: true } } } },
  contract: { select: { id: true, name: true } },
} satisfies Prisma.FundInclude;

export async function listFunds(ctx: TenantCtx, q: z.infer<typeof listFundsQuery>) {
  const where: Prisma.FundWhereInput = {
    ...(q.contractId && { contractId: q.contractId }),
    ...(q.status === "active" && { finishedAt: null, txn: { voidedAt: null } }),
    ...(q.status === "finished" && { finishedAt: { not: null }, txn: { voidedAt: null } }),
    ...(q.status === "all" && { txn: { voidedAt: null } }),
  };
  const rows = await ctx.db.fund.findMany({
    where,
    include,
    // active funds are listed oldest first (that is the order they get spent in)
    orderBy: [{ txn: { date: q.status === "active" ? "asc" : "desc" } }, { id: "asc" }],
    ...pageArgs(q),
  });
  const page = paginate(rows, q.limit);
  const spent = await spentByParent(reader(ctx), page.items.map((f) => f.txnId));
  return {
    items: page.items.map((f) => {
      const s = spent.get(f.txnId) ?? 0n;
      return { ...f, spent: s, ...fundPosition(f.txn.amount, s), finished: f.finishedAt !== null };
    }),
    nextCursor: page.nextCursor,
  };
}

/** Fund statement: received, spent, left, every expense taken from it, and a warning for untraced expenses. */
export async function getFundStatement(ctx: TenantCtx, id: string) {
  const fund = await ctx.db.fund.findFirst({ where: { id }, include });
  if (!fund) throw notFound("Fund");

  const links = await ctx.db.txnLink.findMany({
    where: { parentTxnId: fund.txnId, voidedAt: null, linkType: { tracksAmount: true }, child: { voidedAt: null } },
    include: { child: { select: { id: true, date: true, createdAt: true, amount: true, note: true, counterpartyName: true, category: { select: { id: true, name: true } } } } },
    orderBy: { child: { date: "desc" } },
  });
  const spent = links.reduce((s, l) => s + (l.amount ?? 0n), 0n);

  // Expenses since this money arrived that no fund covers (same contract when the fund belongs to one).
  const untracedWhere: Prisma.MoneyTxnWhereInput = {
    direction: "OUT",
    voidedAt: null,
    date: { gte: fund.txn.date },
    ...(fund.contractId && { contractId: fund.contractId }),
    asChild: { none: { voidedAt: null, linkType: { tracksAmount: true } } },
  };
  const [untracedCount, untracedSum] = await Promise.all([
    ctx.db.moneyTxn.count({ where: untracedWhere }),
    ctx.db.moneyTxn.aggregate({ where: untracedWhere, _sum: { amount: true } }),
  ]);

  return {
    fund: { id: fund.id, txnId: fund.txnId, name: fund.name, type: fund.type, contract: fund.contract, finished: fund.finishedAt !== null, voided: !!fund.txn.voidedAt },
    source: fund.txn,
    received: fund.txn.amount,
    spent,
    ...fundPosition(fund.txn.amount, spent),
    expenses: links.map((l) => ({ linkId: l.id, amountFromFund: l.amount, ...l.child })),
    untraced: { count: untracedCount, amount: untracedSum._sum.amount ?? 0n },
  };
}

export async function updateFund(ctx: TenantCtx, id: string, input: z.infer<typeof updateFundBody>) {
  return ctx.db.$transaction(async (tx) => {
    const before = await tx.fund.findFirst({ where: { id } });
    if (!before) throw notFound("Fund");
    await assertRefs(tx, { contractId: input.contractId });
    const updated = await tx.fund.update({ where: { id }, data: input });
    await audit({ orgId: ctx.orgId, ...actor(ctx), action: "fund.update", entityType: "fund", entityId: id, before: { name: before.name, contractId: before.contractId }, after: input }, rawTx(tx));
    return updated;
  });
}
