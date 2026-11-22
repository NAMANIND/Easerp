import type { TenantCtx } from "../../auth/context";
import { listAccounts } from "./accounts.service";
import { reader } from "./helpers";
import { todayIST } from "./math";
import { fundsWithBalance } from "./posting";

/** Numbers for the dashboard and mobile "See summary" page. All amounts are paise. */
export async function moneySummary(ctx: TenantCtx) {
  const today = todayIST();
  const [accounts, funds, openPayables, payableRows, outTotal, tracedTotal, untracedCount, todayGroups] = await Promise.all([
    listAccounts(ctx, { active: "true" }),
    fundsWithBalance(reader(ctx)),
    ctx.db.payable.findMany({ where: { status: { in: ["OPEN", "PARTIAL"] } }, select: { id: true, amount: true, dueDate: true } }),
    ctx.db.moneyTxn.groupBy({ by: ["payableId"], where: { payableId: { not: null }, voidedAt: null }, _sum: { amount: true } }),
    ctx.db.moneyTxn.aggregate({ where: { direction: "OUT", voidedAt: null }, _sum: { amount: true } }),
    ctx.db.txnLink.aggregate({ where: { voidedAt: null, linkType: { tracksAmount: true }, child: { direction: "OUT", voidedAt: null } }, _sum: { amount: true } }),
    ctx.db.moneyTxn.count({ where: { direction: "OUT", voidedAt: null, asChild: { none: { voidedAt: null, linkType: { tracksAmount: true } } } } }),
    ctx.db.moneyTxn.groupBy({ by: ["direction"], where: { date: today, voidedAt: null, direction: { in: ["IN", "OUT"] } }, _sum: { amount: true } }),
  ]);

  const sumKind = (kind: string) => accounts.filter((a) => a.kind === kind).reduce((s, a) => s + a.balance, 0n);
  const paid = new Map(payableRows.map((r) => [r.payableId, r._sum.amount ?? 0n]));
  let owed = 0n;
  let overdue = 0;
  for (const p of openPayables) {
    const rem = p.amount - (paid.get(p.id) ?? 0n);
    owed += rem;
    if (p.dueDate && p.dueDate < today && rem > 0n) overdue++;
  }
  const today_ = (d: string) => todayGroups.find((g) => g.direction === d)?._sum.amount ?? 0n;

  return {
    accounts: accounts.map((a) => ({ id: a.id, name: a.name, kind: a.kind, balance: a.balance })),
    cash: sumKind("CASH"),
    bank: sumKind("BANK"),
    wallet: sumKind("WALLET"),
    funds: { active: funds.length, remaining: funds.reduce((s, f) => s + (f.remaining > 0n ? f.remaining : 0n), 0n) },
    payables: { open: openPayables.length, outstanding: owed, overdue },
    untraced: { count: untracedCount, amount: (outTotal._sum.amount ?? 0n) - (tracedTotal._sum.amount ?? 0n) },
    today: { in: today_("IN"), out: today_("OUT") },
  };
}
