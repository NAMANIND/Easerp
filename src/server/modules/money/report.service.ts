import type { z } from "zod";
import type { TenantCtx } from "../../auth/context";
import { listContracts } from "./contracts.service";
import { reader, spentByParent } from "./helpers";
import { currentMonthRange, fundPosition, rankTotals, type RankRow } from "./math";
import { listPayables } from "./payables.service";
import type { moneyReportQuery } from "./schemas";

/** Money report for a period (default: this month). Transfers are neither income nor expense. All amounts are paise. */
export async function moneyReport(ctx: TenantCtx, q: z.infer<typeof moneyReportQuery>) {
  const def = currentMonthRange();
  const from = q.from ?? def.from;
  const to = q.to ?? def.to;
  const range = { gte: from, lte: to };
  const live = { voidedAt: null, date: range } as const;

  const [inAgg, outAgg, byCat, bySite, byPayee, tracedAgg, untracedRows, untracedAgg, fundRows, contracts, payables] = await Promise.all([
    ctx.db.moneyTxn.aggregate({ where: { ...live, direction: "IN" }, _sum: { amount: true }, _count: true }),
    ctx.db.moneyTxn.aggregate({ where: { ...live, direction: "OUT" }, _sum: { amount: true }, _count: true }),
    ctx.db.moneyTxn.groupBy({ by: ["categoryId"], where: { ...live, direction: "OUT" }, _sum: { amount: true } }),
    ctx.db.moneyTxn.groupBy({ by: ["siteId"], where: { ...live, direction: "OUT" }, _sum: { amount: true } }),
    ctx.db.moneyTxn.groupBy({ by: ["counterpartyName"], where: { ...live, direction: "OUT" }, _sum: { amount: true } }),
    ctx.db.txnLink.aggregate({ where: { voidedAt: null, linkType: { tracksAmount: true }, child: { ...live, direction: "OUT" } }, _sum: { amount: true } }),
    ctx.db.moneyTxn.findMany({
      where: { ...live, direction: "OUT", asChild: { none: { voidedAt: null, linkType: { tracksAmount: true } } } },
      orderBy: { amount: "desc" },
      take: 10,
      select: { id: true, date: true, createdAt: true, amount: true, counterpartyName: true, category: { select: { name: true } } },
    }),
    ctx.db.moneyTxn.aggregate({ where: { ...live, direction: "OUT", asChild: { none: { voidedAt: null, linkType: { tracksAmount: true } } } }, _sum: { amount: true }, _count: true }),
    ctx.db.fund.findMany({
      where: { txn: { ...live } },
      include: { txn: { select: { amount: true, date: true, counterpartyName: true } }, contract: { select: { name: true } } },
      orderBy: { txn: { date: "desc" } },
      take: 50,
    }),
    listContracts(ctx, { limit: 100, status: "ACTIVE" }),
    listPayables(ctx, { status: "open", limit: 100 }),
  ]);

  const [cats, sites] = await Promise.all([
    ctx.db.category.findMany({ where: { id: { in: byCat.map((r) => r.categoryId).filter((x): x is string => !!x) } }, select: { id: true, name: true } }),
    ctx.db.site.findMany({ where: { id: { in: bySite.map((r) => r.siteId).filter((x): x is string => !!x) } }, select: { id: true, name: true } }),
  ]);
  const catName = new Map(cats.map((c) => [c.id, c.name]));
  const siteName = new Map(sites.map((s) => [s.id, s.name]));
  const toRows = (rows: { key: string | null; name: string; amount: bigint | null }[], limit?: number): RankRow[] =>
    rankTotals(rows.map((r) => ({ key: r.key, name: r.name, amount: r.amount ?? 0n })), limit);

  const spent = await spentByParent(reader(ctx), fundRows.map((f) => f.txnId));
  const received = inAgg._sum.amount ?? 0n;
  const out = outAgg._sum.amount ?? 0n;
  const openPayables = payables.items.filter((p) => p.remaining > 0n);

  return {
    period: { from, to },
    in: received,
    out,
    net: received - out,
    counts: { in: inAgg._count, out: outAgg._count },
    byCategory: toRows(byCat.map((r) => ({ key: r.categoryId, name: r.categoryId ? catName.get(r.categoryId) ?? "Category" : "No category", amount: r._sum.amount }))),
    bySite: toRows(bySite.map((r) => ({ key: r.siteId, name: r.siteId ? siteName.get(r.siteId) ?? "Site" : "No site", amount: r._sum.amount }))),
    byPayee: toRows(byPayee.map((r) => ({ key: r.counterpartyName, name: r.counterpartyName ?? "Not named", amount: r._sum.amount })), 10),
    contracts: contracts.items.map((c) => ({ id: c.id, name: c.name, received: c.received, spent: c.spent, left: c.left })),
    funds: fundRows.map((f) => {
      const s = spent.get(f.txnId) ?? 0n;
      return { id: f.id, name: f.name ?? f.txn.counterpartyName, type: f.type, contract: f.contract?.name ?? null, date: f.txn.date, amount: f.txn.amount, spent: s, ...fundPosition(f.txn.amount, s) };
    }),
    traced: tracedAgg._sum.amount ?? 0n,
    untraced: {
      count: untracedAgg._count,
      amount: untracedAgg._sum.amount ?? 0n,
      items: untracedRows,
    },
    payables: {
      count: openPayables.length,
      outstanding: openPayables.reduce((s, p) => s + p.remaining, 0n),
      overdue: openPayables.filter((p) => p.overdue).length,
      items: [...openPayables].sort((a, b) => (b.remaining > a.remaining ? 1 : -1)).slice(0, 10).map((p) => ({ id: p.id, partyName: p.partyName, remaining: p.remaining, ageDays: p.ageDays, overdue: p.overdue })),
    },
  };
}
