import type { TenantCtx } from "../../auth/context";
import { forbidden, notFound } from "../../http/errors";
import { toPayNow, todayIST } from "./calc";

export const isAdminActor = (ctx: TenantCtx) => ctx.actingAdminId !== null;

export async function requireWorker(ctx: TenantCtx, id: string) {
  const worker = await ctx.db.worker.findFirst({ where: { id } });
  if (!worker) throw notFound("Worker");
  return worker;
}

/** Site ids this user is limited to, or null when they may see every site. */
export async function allowedSiteIds(ctx: TenantCtx): Promise<string[] | null> {
  if (ctx.actingAdminId) return null;
  const rows = await ctx.db.membershipSite.findMany({
    where: { membership: { userId: ctx.user.id, orgId: ctx.orgId } },
    select: { siteId: true },
  });
  return rows.length ? rows.map((r) => r.siteId) : null;
}

export async function assertSiteAllowed(ctx: TenantCtx, siteId: string) {
  const allowed = await allowedSiteIds(ctx);
  if (allowed && !allowed.includes(siteId)) throw forbidden("You do not have access to this site");
  if (!(await ctx.db.site.findFirst({ where: { id: siteId } }))) throw notFound("Site");
}

export interface Balance { balance: bigint; upcoming: bigint; toPayNow: bigint }
const ZERO: Balance = { balance: 0n, upcoming: 0n, toPayNow: 0n };

/** Balance, upcoming and to-pay-now for many workers (or all) in two grouped queries. */
export async function balances(ctx: TenantCtx, workerIds?: string[], today = todayIST()): Promise<Map<string, Balance>> {
  const scope = workerIds ? { workerId: { in: workerIds } } : {};
  const [all, upcoming] = await Promise.all([
    ctx.db.workerLedgerEntry.groupBy({ by: ["workerId"], where: { ...scope, voidedAt: null }, _sum: { amount: true } }),
    ctx.db.workerLedgerEntry.groupBy({
      by: ["workerId"],
      where: { ...scope, voidedAt: null, type: "EARNING", dueOn: { gt: today } },
      _sum: { amount: true },
    }),
  ]);
  const up = new Map(upcoming.map((r) => [r.workerId, r._sum.amount ?? 0n]));
  const out = new Map<string, Balance>();
  for (const r of all) {
    const balance = r._sum.amount ?? 0n;
    const u = up.get(r.workerId) ?? 0n;
    out.set(r.workerId, { balance, upcoming: u, toPayNow: toPayNow(balance, u) });
  }
  return out;
}

export const balanceOf = (m: Map<string, Balance>, workerId: string): Balance => m.get(workerId) ?? ZERO;

/** Date of the worker's latest non-voided payout, or null. */
export async function lastPayoutDate(ctx: TenantCtx, workerId: string): Promise<Date | null> {
  const r = await ctx.db.payout.aggregate({ where: { workerId, voidedAt: null }, _max: { date: true } });
  return r._max.date;
}

/** Pick the account money leaves from: the one in the body, else the first active cash account, else any active one. */
export async function resolveAccountId(ctx: TenantCtx, accountId?: string): Promise<string> {
  if (accountId) {
    if (!(await ctx.db.moneyAccount.findFirst({ where: { id: accountId, active: true } }))) throw notFound("Account");
    return accountId;
  }
  const acc =
    (await ctx.db.moneyAccount.findFirst({ where: { active: true, kind: "CASH" }, orderBy: { name: "asc" } })) ??
    (await ctx.db.moneyAccount.findFirst({ where: { active: true }, orderBy: { name: "asc" } }));
  if (!acc) throw notFound("Money account");
  return acc.id;
}

/** The system "Payroll" category used for every payroll money-out. */
export async function payrollCategoryId(ctx: TenantCtx): Promise<string | null> {
  const c = await ctx.db.category.findFirst({ where: { name: "Payroll", isSystem: true } });
  return c?.id ?? null;
}
