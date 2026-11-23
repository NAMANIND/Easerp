import { spillAcrossFunds } from "@/shared/funds";

/** A fund that still has money, and which account holds it. */
export interface FundRow { txnId: string; accountId: string; remaining: bigint; date: number }
export type LegFunds = "auto" | "none" | { fundTxnId: string; amount: bigint }[];
/** Money taken from ONE account: `funds` is how it is traced (only funds held in that same account). */
export interface Leg { accountId: string; amount: bigint; funds: LegFunds }

/**
 * Manual fund choice: the funds picked decide which accounts pay. Picks are grouped by the account that holds each
 * fund; whatever the picks do not cover is paid from `restAccountId` and is not traced to any fund.
 */
export function legsFromPicks(total: bigint, picks: Record<string, bigint>, funds: FundRow[], restAccountId: string): { legs: Leg[]; rest: bigint } {
  const byAccount = new Map<string, { fundTxnId: string; amount: bigint }[]>();
  let picked = 0n;
  for (const f of funds) {
    const amount = picks[f.txnId];
    if (!amount || amount <= 0n) continue;
    picked += amount;
    byAccount.set(f.accountId, [...(byAccount.get(f.accountId) ?? []), { fundTxnId: f.txnId, amount }]);
  }
  const rest = total > picked ? total - picked : 0n;
  const legs: Leg[] = [...byAccount].map(([accountId, list]) => ({ accountId, amount: list.reduce((s, p) => s + p.amount, 0n), funds: list }));
  if (rest > 0n) {
    const own = legs.find((l) => l.accountId === restAccountId);
    if (own) own.amount += rest; else legs.push({ accountId: restAccountId, amount: rest, funds: "none" });
  }
  return { legs, rest };
}

/** Auto / general: the user says how much comes from each account; funds are chosen per account by the server. */
export function legsFromAccounts(amounts: Record<string, bigint>, funds: "auto" | "none"): Leg[] {
  return Object.entries(amounts).filter(([, a]) => a > 0n).map(([accountId, amount]) => ({ accountId, amount, funds }));
}

/** With one account selected it simply pays the whole amount; with several, amounts typed must add up to the total. */
export function accountAmounts(total: bigint, typed: Record<string, string>, toPaise: (v: string) => bigint): { amounts: Record<string, bigint>; left: bigint } {
  const ids = Object.keys(typed);
  if (ids.length === 1) return { amounts: { [ids[0]!]: total }, left: 0n };
  const amounts: Record<string, bigint> = {};
  let sum = 0n;
  for (const id of ids) { const v = typed[id] && Number(typed[id]) > 0 ? toPaise(typed[id]!) : 0n; amounts[id] = v; sum += v; }
  return { amounts, left: total - sum };
}

/** How much of a leg no fund held in its account can cover (shown as "not covered by a fund"). */
export function uncoveredByFunds(leg: Pick<Leg, "accountId" | "amount">, funds: FundRow[]): bigint {
  const held = funds.filter((f) => f.accountId === leg.accountId).sort((a, b) => a.date - b.date);
  return spillAcrossFunds(leg.amount, held.map((f) => ({ fundTxnId: f.txnId, remaining: f.remaining }))).general;
}

/** The API's `legs` value. */
export function legsParam(legs: Leg[]) {
  return legs.map((l) => ({
    accountId: l.accountId,
    amount: l.amount.toString(),
    funds: typeof l.funds === "string" ? l.funds : l.funds.map((p) => ({ fundTxnId: p.fundTxnId, amount: p.amount.toString() })),
  }));
}
