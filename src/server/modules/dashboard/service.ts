import type { TenantCtx } from "../../auth/context";
import { addTo, resolveRange, sum, zeroed, type Granularity, type Range, type RangeKey } from "./range";

const d = (s: string) => new Date(`${s}T00:00:00.000Z`);

/**
 * Time series for the dashboard charts. Each block is only included when the person may see that module,
 * so one endpoint serves every role. Money is paise (bigint); the client converts for display.
 */
export async function dashboardSeries(ctx: TenantCtx, key: RangeKey, to: string) {
  const r = resolveRange(key, to);
  const [money, billing, payroll] = await Promise.all([
    ctx.can("money:view") ? moneyBlock(ctx, r) : null,
    ctx.can("billing:view") ? billingBlock(ctx, r) : null,
    ctx.can("payroll:view") ? payrollBlock(ctx, r) : null,
  ]);
  return { range: { key: r.key, granularity: r.granularity, start: r.start, end: r.end }, money, billing, payroll };
}

async function moneyBlock(ctx: TenantCtx, r: Range) {
  const g: Granularity = r.granularity;
  const rows = await ctx.db.moneyTxn.groupBy({
    by: ["date", "direction"],
    where: { voidedAt: null, direction: { in: ["IN", "OUT"] }, date: { gte: d(r.start), lte: d(r.end) } },
    _sum: { amount: true },
  });
  const inn = zeroed(r.keys), out = zeroed(r.keys);
  for (const x of rows) addTo(x.direction === "IN" ? inn : out, x.date, x._sum.amount, g);

  // Balance trend: everything before the window (opening balances plus earlier in/out), then a running total.
  const [opening, before, prev, cats] = await Promise.all([
    ctx.db.moneyAccount.aggregate({ _sum: { openingBalance: true } }),
    ctx.db.moneyTxn.groupBy({ by: ["direction"], where: { voidedAt: null, direction: { in: ["IN", "OUT"] }, date: { lt: d(r.start) } }, _sum: { amount: true } }),
    ctx.db.moneyTxn.groupBy({ by: ["direction"], where: { voidedAt: null, direction: { in: ["IN", "OUT"] }, date: { gte: d(r.prevStart), lte: d(r.prevEnd) } }, _sum: { amount: true } }),
    ctx.db.moneyTxn.groupBy({ by: ["categoryId"], where: { voidedAt: null, direction: "OUT", date: { gte: d(r.start), lte: d(r.end) } }, _sum: { amount: true } }),
  ]);
  const beforeIn = before.find((b) => b.direction === "IN")?._sum.amount ?? 0n;
  const beforeOut = before.find((b) => b.direction === "OUT")?._sum.amount ?? 0n;
  let running = (opening._sum.openingBalance ?? 0n) + beforeIn - beforeOut;
  const series = r.keys.map((k) => {
    running += inn.get(k)! - out.get(k)!;
    return { date: k, in: inn.get(k)!, out: out.get(k)!, balance: running };
  });

  const names = new Map((await ctx.db.category.findMany({ where: { id: { in: cats.map((c) => c.categoryId).filter((x): x is string => !!x) } }, select: { id: true, name: true } })).map((c) => [c.id, c.name]));
  const ranked = cats.map((c) => ({ name: c.categoryId ? names.get(c.categoryId) ?? "Other" : "No category", amount: c._sum.amount ?? 0n })).sort((a, b) => (a.amount < b.amount ? 1 : -1));
  const top = ranked.slice(0, 5);
  const rest = ranked.slice(5).reduce((s, c) => s + c.amount, 0n);
  const byCategory = rest > 0n ? [...top, { name: "Everything else", amount: rest }] : top;

  return {
    series,
    totals: { in: sum(inn), out: sum(out) },
    previous: { in: prev.find((p) => p.direction === "IN")?._sum.amount ?? 0n, out: prev.find((p) => p.direction === "OUT")?._sum.amount ?? 0n },
    balance: running,
    byCategory,
  };
}

async function billingBlock(ctx: TenantCtx, r: Range) {
  const g = r.granularity;
  const [bills, pays, prevBills, prevPays] = await Promise.all([
    ctx.db.bill.groupBy({ by: ["date"], where: { status: "ACTIVE", date: { gte: d(r.start), lte: d(r.end) } }, _sum: { total: true } }),
    ctx.db.payment.groupBy({ by: ["date"], where: { voidedAt: null, date: { gte: d(r.start), lte: d(r.end) } }, _sum: { amount: true } }),
    ctx.db.bill.aggregate({ where: { status: "ACTIVE", date: { gte: d(r.prevStart), lte: d(r.prevEnd) } }, _sum: { total: true } }),
    ctx.db.payment.aggregate({ where: { voidedAt: null, date: { gte: d(r.prevStart), lte: d(r.prevEnd) } }, _sum: { amount: true } }),
  ]);
  const sales = zeroed(r.keys), collected = zeroed(r.keys);
  for (const b of bills) addTo(sales, b.date, b._sum.total, g);
  for (const p of pays) addTo(collected, p.date, p._sum.amount, g);
  return {
    series: r.keys.map((k) => ({ date: k, sales: sales.get(k)!, collected: collected.get(k)! })),
    totals: { sales: sum(sales), collected: sum(collected) },
    previous: { sales: prevBills._sum.total ?? 0n, collected: prevPays._sum.amount ?? 0n },
  };
}

async function payrollBlock(ctx: TenantCtx, r: Range) {
  const g = r.granularity;
  const worked = { in: ["PRESENT", "HALF"] as ("PRESENT" | "HALF")[] };
  const [rows, prev, bySite] = await Promise.all([
    ctx.db.attendance.groupBy({ by: ["date"], where: { status: worked, date: { gte: d(r.start), lte: d(r.end) } }, _sum: { amount: true } }),
    ctx.db.attendance.aggregate({ where: { status: worked, date: { gte: d(r.prevStart), lte: d(r.prevEnd) } }, _sum: { amount: true } }),
    ctx.db.attendance.groupBy({ by: ["siteId"], where: { status: worked, date: { gte: d(r.start), lte: d(r.end) } }, _sum: { amount: true } }),
  ]);
  const earned = zeroed(r.keys);
  for (const x of rows) addTo(earned, x.date, x._sum.amount, g);
  const sites = new Map((await ctx.db.site.findMany({ where: { id: { in: bySite.map((s) => s.siteId) } }, select: { id: true, name: true } })).map((s) => [s.id, s.name]));
  return {
    series: r.keys.map((k) => ({ date: k, earned: earned.get(k)! })),
    total: sum(earned),
    previous: prev._sum.amount ?? 0n,
    bySite: bySite.map((s) => ({ name: sites.get(s.siteId) ?? "Site", amount: s._sum.amount ?? 0n })).sort((a, b) => (a.amount < b.amount ? 1 : -1)),
  };
}
