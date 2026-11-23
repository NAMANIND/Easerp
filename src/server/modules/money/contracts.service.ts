import type { Prisma } from "@prisma/client";
import type { z } from "zod";
import { audit } from "../../audit";
import type { TenantCtx } from "../../auth/context";
import { conflict, notFound } from "../../http/errors";
import { pageArgs, paginate } from "../../http/pagination";
import { actor, assertRefs, reader, spentByParent } from "./helpers";
import { fundPosition } from "./math";
import type { createContractBody, listContractsQuery, updateContractBody } from "./schemas";

/** received / spent / left for a set of contracts, from their funds. */
async function totals(ctx: TenantCtx, contractIds: string[]) {
  const funds = await ctx.db.fund.findMany({
    where: { contractId: { in: contractIds }, txn: { voidedAt: null } },
    select: { contractId: true, txnId: true, txn: { select: { amount: true } } },
  });
  const spent = await spentByParent(reader(ctx), funds.map((f) => f.txnId));
  const out = new Map<string, { received: bigint; spent: bigint }>();
  for (const f of funds) {
    const cur = out.get(f.contractId!) ?? { received: 0n, spent: 0n };
    cur.received += f.txn.amount;
    cur.spent += spent.get(f.txnId) ?? 0n;
    out.set(f.contractId!, cur);
  }
  return (id: string) => {
    const t = out.get(id) ?? { received: 0n, spent: 0n };
    return { received: t.received, spent: t.spent, left: fundPosition(t.received, t.spent).remaining };
  };
}

export async function listContracts(ctx: TenantCtx, q: z.infer<typeof listContractsQuery>) {
  const where: Prisma.ContractWhereInput = {
    ...(q.status && { status: q.status }),
    ...(q.q && { name: { contains: q.q, mode: "insensitive" } }),
  };
  const rows = await ctx.db.contract.findMany({
    where,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    include: { customer: { select: { id: true, name: true } }, site: { select: { id: true, name: true } } },
    ...pageArgs(q),
  });
  const page = paginate(rows, q.limit);
  const sum = await totals(ctx, page.items.map((c) => c.id));
  return { items: page.items.map((c) => ({ ...c, ...sum(c.id) })), nextCursor: page.nextCursor };
}

export async function createContract(ctx: TenantCtx, input: z.infer<typeof createContractBody>) {
  if (await ctx.db.contract.findFirst({ where: { name: input.name } })) throw conflict("A contract with that name exists");
  await assertRefs(reader(ctx), { siteId: input.siteId });
  if (input.customerId && !(await ctx.db.customer.findFirst({ where: { id: input.customerId } }))) throw notFound("Customer");
  const contract = await ctx.db.contract.create({ data: { name: input.name, customerId: input.customerId ?? null, siteId: input.siteId ?? null } as never });
  await audit({ orgId: ctx.orgId, ...actor(ctx), action: "contract.create", entityType: "contract", entityId: contract.id, after: input });
  return contract;
}

export async function updateContract(ctx: TenantCtx, id: string, input: z.infer<typeof updateContractBody>) {
  const before = await ctx.db.contract.findFirst({ where: { id } });
  if (!before) throw notFound("Contract");
  if (input.name && input.name !== before.name && (await ctx.db.contract.findFirst({ where: { name: input.name } }))) {
    throw conflict("A contract with that name exists");
  }
  await assertRefs(reader(ctx), { siteId: input.siteId });
  if (input.customerId && !(await ctx.db.customer.findFirst({ where: { id: input.customerId } }))) throw notFound("Customer");
  const updated = await ctx.db.contract.update({ where: { id }, data: input });
  await audit({ orgId: ctx.orgId, ...actor(ctx), action: "contract.update", entityType: "contract", entityId: id, before: { name: before.name, status: before.status }, after: input });
  return updated;
}

/** Contract page: funds, received / spent / left, spent by category and every expense taken from it. */
export async function getContract(ctx: TenantCtx, id: string) {
  const contract = await ctx.db.contract.findFirst({
    where: { id },
    include: { customer: { select: { id: true, name: true } }, site: { select: { id: true, name: true } } },
  });
  if (!contract) throw notFound("Contract");

  const funds = await ctx.db.fund.findMany({
    where: { contractId: id },
    include: { txn: { select: { id: true, amount: true, date: true, voidedAt: true, counterpartyName: true } } },
    orderBy: { txn: { date: "asc" } },
  });
  const live = funds.filter((f) => !f.txn.voidedAt);
  const spentMap = await spentByParent(reader(ctx), live.map((f) => f.txnId));

  const links = await ctx.db.txnLink.findMany({
    where: { parentTxnId: { in: live.map((f) => f.txnId) }, voidedAt: null, linkType: { tracksAmount: true }, child: { voidedAt: null } },
    include: { child: { select: { id: true, date: true, createdAt: true, amount: true, note: true, counterpartyName: true, category: { select: { id: true, name: true } } } } },
    orderBy: { child: { date: "desc" } },
  });

  const byCategory = new Map<string, { categoryId: string | null; name: string; spent: bigint }>();
  for (const l of links) {
    const key = l.child.category?.id ?? "none";
    const cur = byCategory.get(key) ?? { categoryId: l.child.category?.id ?? null, name: l.child.category?.name ?? "No category", spent: 0n };
    cur.spent += l.amount ?? 0n;
    byCategory.set(key, cur);
  }

  const received = live.reduce((s, f) => s + f.txn.amount, 0n);
  const spent = live.reduce((s, f) => s + (spentMap.get(f.txnId) ?? 0n), 0n);
  return {
    contract,
    received,
    spent,
    left: fundPosition(received, spent).remaining,
    funds: funds.map((f) => {
      const fSpent = spentMap.get(f.txnId) ?? 0n;
      return { id: f.id, txnId: f.txnId, name: f.name, type: f.type, date: f.txn.date, amount: f.txn.amount, voided: !!f.txn.voidedAt, spent: fSpent, remaining: f.txn.amount - fSpent, finished: f.finishedAt !== null };
    }),
    spentByCategory: [...byCategory.values()].sort((a, b) => (b.spent > a.spent ? 1 : -1)),
    expenses: links.map((l) => ({ linkId: l.id, fundTxnId: l.parentTxnId, amountFromFund: l.amount, ...l.child })),
  };
}
