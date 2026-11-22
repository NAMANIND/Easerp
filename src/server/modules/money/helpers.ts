import type { Prisma } from "@prisma/client";
import type { TenantCtx } from "../../auth/context";
import { AppError, notFound } from "../../http/errors";
import { payableStatus } from "./math";
import type { Tx } from "./posting";

/** Read helpers take a transaction-shaped client; `ctx.db` has the same model methods. */
export const reader = (ctx: TenantCtx) => ctx.db as unknown as Tx;
/** The audit() helper wants a raw transaction client. */
export const rawTx = (tx: Tx) => tx as unknown as Prisma.TransactionClient;

export const actor = (ctx: TenantCtx) => ({ actorUserId: ctx.user.id, actorIsAdmin: ctx.actingAdminId !== null });

/**
 * Foreign keys do not know about tenants, so every id that arrives from the client must be checked to
 * belong to the caller's org before it is stored.
 */
export async function assertRefs(
  tx: Tx,
  refs: { accountId?: string | null; toAccountId?: string | null; categoryId?: string | null; siteId?: string | null; contractId?: string | null },
) {
  const checks: [string, string | null | undefined, () => Promise<unknown>][] = [
    ["accountId", refs.accountId, () => tx.moneyAccount.findFirst({ where: { id: refs.accountId!, active: true } })],
    ["toAccountId", refs.toAccountId, () => tx.moneyAccount.findFirst({ where: { id: refs.toAccountId!, active: true } })],
    ["categoryId", refs.categoryId, () => tx.category.findFirst({ where: { id: refs.categoryId! } })],
    ["siteId", refs.siteId, () => tx.site.findFirst({ where: { id: refs.siteId! } })],
    ["contractId", refs.contractId, () => tx.contract.findFirst({ where: { id: refs.contractId! } })],
  ];
  for (const [field, value, find] of checks) {
    if (value && !(await find())) throw new AppError("VALIDATION", `Unknown ${field.replace("Id", "")}`, { [field]: "Not found" });
  }
}

/** Sum of tracked, non-voided link amounts by child txn (how much of each expense is covered by funds). */
export async function tracedByChild(tx: Tx, childIds: string[]): Promise<Map<string, bigint>> {
  if (!childIds.length) return new Map();
  const rows = await tx.txnLink.groupBy({
    by: ["childTxnId"],
    where: { childTxnId: { in: childIds }, voidedAt: null, linkType: { tracksAmount: true } },
    _sum: { amount: true },
  });
  return new Map(rows.map((r) => [r.childTxnId, r._sum.amount ?? 0n]));
}

/** Sum of tracked, non-voided link amounts by parent txn (how much of each fund has been spent). */
export async function spentByParent(tx: Tx, parentIds: string[]): Promise<Map<string, bigint>> {
  if (!parentIds.length) return new Map();
  const rows = await tx.txnLink.groupBy({
    by: ["parentTxnId"],
    where: { parentTxnId: { in: parentIds }, voidedAt: null, linkType: { tracksAmount: true } },
    _sum: { amount: true },
  });
  return new Map(rows.map((r) => [r.parentTxnId, r._sum.amount ?? 0n]));
}

/** Keep Fund.finishedAt in step with its balance (call after links are added or voided). */
export async function syncFundFinished(tx: Tx, fundTxnId: string) {
  const fund = await tx.fund.findFirst({ where: { txnId: fundTxnId }, include: { txn: { select: { amount: true } } } });
  if (!fund) return;
  const spent = (await spentByParent(tx, [fundTxnId])).get(fundTxnId) ?? 0n;
  const finished = fund.txn.amount - spent <= 0n;
  if (finished !== (fund.finishedAt !== null)) {
    await tx.fund.update({ where: { id: fund.id }, data: { finishedAt: finished ? new Date() : null } });
  }
}

/** Paid so far on a payable = sum of its non-voided settling payments. */
export async function payablePaid(tx: Tx, payableId: string): Promise<bigint> {
  const r = await tx.moneyTxn.aggregate({ where: { payableId, voidedAt: null }, _sum: { amount: true } });
  return r._sum.amount ?? 0n;
}

/** Recompute and store a payable's status from its payments (call after paying or voiding a payment). */
export async function syncPayableStatus(tx: Tx, payableId: string) {
  const p = await tx.payable.findFirst({ where: { id: payableId } });
  if (!p || p.status === "VOID") return p;
  const status = payableStatus(p.amount, await payablePaid(tx, payableId));
  return status === p.status ? p : tx.payable.update({ where: { id: p.id }, data: { status } });
}

export const required = <T>(value: T | null | undefined, what: string): T => {
  if (value === null || value === undefined) throw notFound(what);
  return value;
};
