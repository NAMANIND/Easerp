import type { z } from "zod";
import type { TenantCtx } from "../../auth/context";
import { UNITS } from "./calc";
import type { summaryQuery } from "./schemas";
import { balances } from "./shared";

/** Workers with money payable today, plus the two headline totals. */
export async function getDue(ctx: TenantCtx) {
  const bal = await balances(ctx);
  const due = [...bal].filter(([, b]) => b.toPayNow > 0n);
  const workers = await ctx.db.worker.findMany({
    where: { id: { in: due.map(([id]) => id) } },
    select: { id: true, name: true, phone: true, leftOn: true },
  });
  const byId = new Map(workers.map((w) => [w.id, w]));
  return {
    totalToPay: due.reduce((s, [, b]) => s + b.toPayNow, 0n),
    advancesOut: [...bal].reduce((s, [, b]) => (b.balance < 0n ? s - b.balance : s), 0n),
    workers: due
      .map(([id, b]) => ({ ...byId.get(id)!, ...b }))
      .sort((a, b) => (a.toPayNow < b.toPayNow ? 1 : -1)),
  };
}

/** Per-worker days, earned, bonus, advances, paid and current balance for a period, plus cost per site. */
export async function getSummary(ctx: TenantCtx, q: z.infer<typeof summaryQuery>) {
  const range = { gte: q.from, lte: q.to };
  const [att, led, perSite, bal] = await Promise.all([
    ctx.db.attendance.groupBy({ by: ["workerId", "status"], where: { date: range }, _count: true }),
    ctx.db.workerLedgerEntry.groupBy({ by: ["workerId", "type"], where: { date: range, voidedAt: null }, _sum: { amount: true } }),
    ctx.db.attendance.groupBy({ by: ["siteId"], where: { date: range }, _sum: { amount: true } }),
    balances(ctx),
  ]);

  type Row = { workerId: string; days: number; earned: bigint; bonus: bigint; advances: bigint; paid: bigint; adjustments: bigint };
  const rows = new Map<string, Row>();
  const row = (id: string) => rows.get(id) ?? rows.set(id, { workerId: id, days: 0, earned: 0n, bonus: 0n, advances: 0n, paid: 0n, adjustments: 0n }).get(id)!;
  for (const a of att) row(a.workerId).days += UNITS[a.status] * a._count;
  for (const l of led) {
    const r = row(l.workerId);
    const v = l._sum.amount ?? 0n;
    if (l.type === "EARNING") r.earned += v;
    else if (l.type === "BONUS") r.bonus += v;
    else if (l.type === "ADVANCE") r.advances += -v;
    else if (l.type === "PAYOUT") r.paid += -v;
    else r.adjustments += v;
  }

  const [workers, sites] = await Promise.all([
    ctx.db.worker.findMany({ where: { id: { in: [...rows.keys()] } }, select: { id: true, name: true } }),
    ctx.db.site.findMany({ where: { id: { in: perSite.map((s) => s.siteId) } }, select: { id: true, name: true } }),
  ]);
  const names = new Map(workers.map((w) => [w.id, w.name]));
  const siteNames = new Map(sites.map((s) => [s.id, s.name]));

  const list = [...rows.values()]
    .map((r) => ({ ...r, name: names.get(r.workerId) ?? "", balance: bal.get(r.workerId)?.balance ?? 0n }))
    .sort((a, b) => a.name.localeCompare(b.name));
  return {
    from: q.from,
    to: q.to,
    workers: list,
    totals: {
      earned: list.reduce((s, r) => s + r.earned, 0n),
      bonus: list.reduce((s, r) => s + r.bonus, 0n),
      advances: list.reduce((s, r) => s + r.advances, 0n),
      paid: list.reduce((s, r) => s + r.paid, 0n),
    },
    costPerSite: perSite.map((s) => ({ siteId: s.siteId, siteName: siteNames.get(s.siteId) ?? "", amount: s._sum.amount ?? 0n })),
  };
}
