/**
 * Pure payroll maths. No database, no clock (pass `today` in). Everything here is unit tested.
 * Dates are UTC-midnight `Date`s, which is how Prisma returns `@db.Date` columns.
 */
import type { AttendanceStatus, LedgerEntryType, PayCycle } from "@prisma/client";

/** How much of a day each status counts for. */
export const UNITS: Record<AttendanceStatus, number> = { PRESENT: 1, HALF: 0.5, ABSENT: 0, PENDING: 0 };

/** Ledger sign by entry type. CORRECTION is signed by the caller. */
export const LEDGER_SIGN: Record<Exclude<LedgerEntryType, "CORRECTION">, 1 | -1> = {
  EARNING: 1, BONUS: 1, CASH_RETURNED: 1, ADVANCE: -1, PAYOUT: -1,
};

const MS_DAY = 86_400_000;
export const addDays = (d: Date, n: number) => new Date(d.getTime() + n * MS_DAY);

/** Today's calendar date in India (UTC midnight of that date). */
export function todayIST(now = new Date()): Date {
  const ist = new Date(now.getTime() + 5.5 * 3_600_000);
  return new Date(Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate()));
}

/** Rounded integer division (half up) for non-negative values. */
const divRound = (num: bigint, den: bigint) => (2n * num + den) / (2n * den);

/**
 * What a worker earns for one day.
 * Present = full rate, Half = half rate, Absent/Pending = 0.
 * Overtime = rate / hoursPerDay x multiplier x hours (only on days worked).
 */
export function dayEarning(i: {
  status: AttendanceStatus;
  ratePerDay: bigint;
  overtimeHours?: number;
  hoursPerDay: number;
  overtimeMultiplier: number;
}): bigint {
  const units = UNITS[i.status];
  if (units === 0) return 0n;
  const base = units === 1 ? i.ratePerDay : divRound(i.ratePerDay, 2n);
  const hours = Math.round((i.overtimeHours ?? 0) * 100);
  if (hours <= 0) return base;
  const mult = Math.round(i.overtimeMultiplier * 100);
  const overtime = divRound(i.ratePerDay * BigInt(hours) * BigInt(mult), BigInt(i.hoursPerDay) * 10_000n);
  return base + overtime;
}

/** When a day's earning becomes payable: daily = that day, weekly = org week-end day, monthly = month end. */
export function dueDate(cycle: PayCycle, date: Date, weekEndDay: number): Date {
  if (cycle === "DAILY") return date;
  if (cycle === "WEEKLY") return addDays(date, (weekEndDay - date.getUTCDay() + 7) % 7);
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0));
}

/** The rate in force on `date`: the latest row whose effectiveFrom is on or before it. */
/** The rate for a day to be marked. A day before the first recorded rate uses that first rate (people are often added after they started working). */
export function rateForDay<T extends { ratePerDay: bigint; effectiveFrom: Date }>(rates: T[], date: Date): T | null {
  return rateOn(rates, date) ?? [...rates].sort((a, b) => +a.effectiveFrom - +b.effectiveFrom)[0] ?? null;
}

export function rateOn<T extends { ratePerDay: bigint; effectiveFrom: Date }>(rates: T[], date: Date): T | null {
  let best: T | null = null;
  for (const r of rates) {
    if (r.effectiveFrom <= date && (!best || r.effectiveFrom > best.effectiveFrom)) best = r;
  }
  return best;
}

export interface LedgerRow {
  type: LedgerEntryType;
  amount: bigint;
  dueOn: Date | null;
  voidedAt: Date | null;
}

export interface BalanceSummary {
  /** Sum of all non-voided entries. + we owe the worker, - the worker owes us. */
  balance: bigint;
  /** Earnings whose period has not ended yet. */
  upcoming: bigint;
  /** balance - upcoming. What can be paid today. */
  toPayNow: bigint;
}

export const toPayNow = (balance: bigint, upcoming: bigint) => balance - upcoming;

export function summarize(entries: LedgerRow[], today: Date): BalanceSummary {
  let balance = 0n;
  let upcoming = 0n;
  for (const e of entries) {
    if (e.voidedAt) continue;
    balance += e.amount;
    if (e.type === "EARNING" && e.dueOn && e.dueOn > today) upcoming += e.amount;
  }
  return { balance, upcoming, toPayNow: toPayNow(balance, upcoming) };
}

/** Add `balanceAfter` to ordered entries. Voided entries show but do not move the balance. */
export function runningBalance<T extends { amount: bigint; voidedAt: Date | null }>(entries: T[], opening = 0n) {
  let b = opening;
  return entries.map((e) => {
    if (!e.voidedAt) b += e.amount;
    return { ...e, balanceAfter: b };
  });
}

export type PayoutMode = "due" | "full" | "custom";

/**
 * Suggested amount and the most that may be paid out as wages.
 *  due    -> what is payable today (max = same)
 *  full   -> whole balance including upcoming days
 *  custom -> any amount up to what we owe (the balance)
 */
export function payoutLimits(mode: PayoutMode, s: BalanceSummary, custom?: bigint) {
  const owedNow = s.toPayNow > 0n ? s.toPayNow : 0n;
  const owed = s.balance > 0n ? s.balance : 0n;
  if (mode === "due") return { amount: owedNow, max: owedNow };
  if (mode === "full") return { amount: owed, max: owed };
  return { amount: custom ?? 0n, max: owed };
}
