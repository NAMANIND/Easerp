/** Pure money math: no database, fully unit tested. Services feed these with query results. */

export type TxnDirectionLike = "IN" | "OUT" | "TRANSFER";

export interface BalanceRow {
  direction: TxnDirectionLike;
  accountId: string;
  toAccountId: string | null;
  amount: bigint;
}

/** Balance of one account = opening + IN - OUT, and for transfers - when it is the source, + when the target. */
export function accountBalance(accountId: string, opening: bigint, rows: BalanceRow[]): bigint {
  let bal = opening;
  for (const r of rows) {
    if (r.direction === "IN" && r.accountId === accountId) bal += r.amount;
    else if (r.direction === "OUT" && r.accountId === accountId) bal -= r.amount;
    else if (r.direction === "TRANSFER") {
      if (r.accountId === accountId) bal -= r.amount;
      if (r.toAccountId === accountId) bal += r.amount;
    }
  }
  return bal;
}

export type TracedStatus = "TRACED" | "PARTLY" | "NOT_TRACED";

/** How much of an expense is covered by funds. */
export function tracedStatus(amount: bigint, traced: bigint): TracedStatus {
  if (traced <= 0n) return "NOT_TRACED";
  return traced >= amount ? "TRACED" : "PARTLY";
}

/** Fund position: what is left and whether it is finished. */
export function fundPosition(received: bigint, spent: bigint) {
  const remaining = received - spent;
  return { remaining, finished: remaining <= 0n, spentPct: received > 0n ? Number((spent * 10000n) / received) / 100 : 0 };
}

export type PayableStatusLike = "OPEN" | "PARTIAL" | "PAID";

/** Payable status derives from what has been paid. */
export function payableStatus(amount: bigint, paid: bigint): PayableStatusLike {
  if (paid <= 0n) return "OPEN";
  return paid >= amount ? "PAID" : "PARTIAL";
}

/** Whole days between a business date and `now` (never negative). */
export function ageDays(from: Date, now: Date = new Date()): number {
  const ms = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) -
    Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate());
  return Math.max(0, Math.floor(ms / 86_400_000));
}

/** Today's calendar date in India, as the UTC-midnight Date that @db.Date columns use. */
export function todayIST(now: Date = new Date()): Date {
  const s = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(now); // YYYY-MM-DD
  return new Date(`${s}T00:00:00.000Z`);
}

/** True if adding a link from `from` to `to` would create a cycle, given existing edges parent→child. */
export function wouldCycle(edges: { parent: string; child: string }[], from: string, to: string): boolean {
  // adding from→to; a cycle exists if `from` is reachable from `to`
  const next = new Map<string, string[]>();
  for (const e of edges) next.set(e.parent, [...(next.get(e.parent) ?? []), e.child]);
  const seen = new Set<string>();
  const stack = [to];
  while (stack.length) {
    const cur = stack.pop()!;
    if (cur === from) return true;
    if (seen.has(cur)) continue;
    seen.add(cur);
    stack.push(...(next.get(cur) ?? []));
  }
  return false;
}

export interface RankRow { key: string | null; name: string; amount: bigint }

/** Merge rows with the same key, biggest first, keep the top `limit` and fold the rest into "Others". */
export function rankTotals(rows: RankRow[], limit = 10): RankRow[] {
  const merged = new Map<string, RankRow>();
  for (const r of rows) {
    const k = r.key ?? `name:${r.name}`;
    const cur = merged.get(k);
    if (cur) cur.amount += r.amount;
    else merged.set(k, { ...r });
  }
  const sorted = [...merged.values()].sort((a, b) => (b.amount > a.amount ? 1 : b.amount < a.amount ? -1 : a.name.localeCompare(b.name)));
  if (sorted.length <= limit) return sorted;
  const rest = sorted.slice(limit).reduce((s, r) => s + r.amount, 0n);
  return [...sorted.slice(0, limit), { key: "others", name: "Others", amount: rest }];
}

/**
 * The amount of an entry can change only while nothing depends on it: no live links, and it is not
 * a payroll / billing row or a payable payment (those have their own ledgers).
 */
export function canEditAmount(t: { source: string; linkCount: number; payableId?: string | null }): boolean {
  return t.source === "MANUAL" && t.linkCount === 0 && !t.payableId;
}

/** First day of the month of `now` (India) .. `now`, as @db.Date style dates. */
export function currentMonthRange(now: Date = new Date()): { from: Date; to: Date } {
  const today = todayIST(now);
  return { from: new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1)), to: today };
}
