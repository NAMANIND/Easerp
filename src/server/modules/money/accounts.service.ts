import type { z } from "zod";
import { audit } from "../../audit";
import type { TenantCtx } from "../../auth/context";
import { conflict, notFound } from "../../http/errors";
import { actor } from "./helpers";
import { accountBalance, type BalanceRow } from "./math";
import type { createAccountBody, listAccountsQuery, updateAccountBody } from "./schemas";

/** Non-voided money rows that touch accounts, reduced to what the balance math needs. */
async function balanceRows(ctx: TenantCtx): Promise<BalanceRow[]> {
  const groups = await ctx.db.moneyTxn.groupBy({
    by: ["direction", "accountId", "toAccountId"],
    where: { voidedAt: null },
    _sum: { amount: true },
  });
  return groups.map((g) => ({ direction: g.direction, accountId: g.accountId, toAccountId: g.toAccountId, amount: g._sum.amount ?? 0n }));
}

export async function listAccounts(ctx: TenantCtx, q: z.infer<typeof listAccountsQuery>) {
  const [accounts, rows] = await Promise.all([
    ctx.db.moneyAccount.findMany({ where: q.active ? { active: q.active === "true" } : {}, orderBy: [{ kind: "asc" }, { name: "asc" }] }),
    balanceRows(ctx),
  ]);
  return accounts.map((a) => ({ ...a, balance: accountBalance(a.id, a.openingBalance, rows) }));
}

export async function createAccount(ctx: TenantCtx, input: z.infer<typeof createAccountBody>) {
  if (await ctx.db.moneyAccount.findFirst({ where: { name: input.name } })) throw conflict("An account with that name exists");
  const account = await ctx.db.moneyAccount.create({ data: { name: input.name, kind: input.kind, openingBalance: input.openingBalance ?? 0n } as never });
  await audit({ orgId: ctx.orgId, ...actor(ctx), action: "account.create", entityType: "money_account", entityId: account.id, after: input });
  return { ...account, balance: account.openingBalance };
}

export async function updateAccount(ctx: TenantCtx, id: string, input: z.infer<typeof updateAccountBody>) {
  const before = await ctx.db.moneyAccount.findFirst({ where: { id } });
  if (!before) throw notFound("Account");
  if (input.name && input.name !== before.name && (await ctx.db.moneyAccount.findFirst({ where: { name: input.name } }))) {
    throw conflict("An account with that name exists");
  }
  const updated = await ctx.db.moneyAccount.update({ where: { id }, data: input });
  await audit({ orgId: ctx.orgId, ...actor(ctx), action: "account.update", entityType: "money_account", entityId: id, before: { name: before.name, active: before.active, openingBalance: before.openingBalance }, after: input });
  return { ...updated, balance: accountBalance(id, updated.openingBalance, await balanceRows(ctx)) };
}
