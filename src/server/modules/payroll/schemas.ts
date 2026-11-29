import { z } from "zod";
import { pageQuery } from "../../http/pagination";

// ── building blocks ─────────────────────────────────────────────────────────
/** Positive paise. JSON may send a string ("250000") or an integer. */
export const paise = z
  .union([z.string().regex(/^\d+$/, "Whole paise only"), z.number().int().nonnegative()])
  .transform((v) => BigInt(v))
  .refine((v) => v > 0n, "Must be greater than zero");

/** Non-zero signed paise, for corrections. */
export const signedPaise = z
  .union([z.string().regex(/^-?\d+$/, "Whole paise only"), z.number().int()])
  .transform((v) => BigInt(v))
  .refine((v) => v !== 0n, "Cannot be zero");

const date = z.coerce.date();
const payCycle = z.enum(["DAILY", "WEEKLY", "MONTHLY"]);
const payMode = z.enum(["CASH", "UPI", "BANK", "CHEQUE"]);

/** Which funds a money-out draws from: oldest first (default), general funds, or an explicit split. */
export const fundsChoice = z
  .union([z.enum(["auto", "none"]), z.array(z.object({ fundTxnId: z.string(), amount: paise })).min(1)])
  .default("auto");

// ── workers ─────────────────────────────────────────────────────────────────
export const listWorkersQuery = pageQuery.extend({
  q: z.string().optional(),
  filter: z.enum(["all", "to_pay", "owes_advance", "weekly", "daily", "monthly", "left"]).default("all"),
  siteId: z.string().optional(),
});

const siteAssignment = z.object({ siteId: z.string(), cycle: payCycle, /** Optional: a worker paid a different amount each day has no fixed rate and is paid per day in attendance. */ ratePerDay: paise.optional() });

export const createWorkerBody = z.object({
  name: z.string().min(1).max(100),
  phone: z.string().max(20).optional(),
  address: z.string().max(300).optional(),
  joinedOn: date.optional(),
  payMode: payMode.optional(),
  notes: z.string().max(500).optional(),
  sites: z.array(siteAssignment).default([]),
});

export const updateWorkerBody = z
  .object({
    name: z.string().min(1).max(100),
    phone: z.string().max(20).nullable(),
    address: z.string().max(300).nullable(),
    joinedOn: date.nullable(),
    payMode: payMode.nullable(),
    notes: z.string().max(500).nullable(),
    /** true = mark as Left today (warns if balance is not zero), false = reactivate. */
    left: z.boolean(),
  })
  .partial();

export const setSitesBody = z.object({
  sites: z
    .array(
      z.object({
        siteId: z.string(),
        cycle: payCycle,
        /** false removes the worker from the site (history is kept). */
        active: z.boolean().default(true),
        /** When given and different from today's rate, a new rate row is added. */
        ratePerDay: paise.optional(),
        effectiveFrom: date.optional(),
      }),
    )
    .min(1),
});

export const addRateBody = z.object({ siteId: z.string(), ratePerDay: paise, effectiveFrom: date });

// ── attendance ──────────────────────────────────────────────────────────────
const attendanceStatus = z.enum(["PRESENT", "HALF", "ABSENT", "PENDING"]);

export const siteDayQuery = z.object({ siteId: z.string(), date });
export const monthQuery = z.object({ month: z.string().regex(/^\d{4}-\d{2}$/, "Use YYYY-MM") });
export const overviewQuery = z.object({ date });
const isoDay = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD");
/** A month (YYYY-MM) or any range of up to 62 days (from / to). */
export const sheetQuery = z.object({ siteId: z.string(), month: z.string().regex(/^\d{4}-\d{2}$/, "Use YYYY-MM").optional(), from: isoDay.optional(), to: isoDay.optional() })
  .refine((q) => !!q.month || (!!q.from && !!q.to), { message: "Give a month, or from and to" });

export const saveAttendanceBody = z.object({
  siteId: z.string(),
  date,
  entries: z
    .array(
      z.object({
        workerId: z.string(),
        status: attendanceStatus,
        overtimeHours: z.number().min(0).max(24).optional(),
        note: z.string().max(200).optional(),
        /** A worker not assigned to this site yet ("+ Worker not listed"). Needs payroll:rates when a rate is given. */
        ratePerDay: paise.optional(),
        /** Pay for this one day only, instead of the site rate. Needs payroll:rates. */
        dayRate: paise.optional(),
        cycle: payCycle.optional(),
        /** Keep the worker on this site afterwards (default: only for this day). */
        permanent: z.boolean().optional(),
      }),
    )
    .min(1)
    .max(300),
});

// ── ledger ──────────────────────────────────────────────────────────────────
const money = {
  date: date.optional(),
  note: z.string().max(300).optional(),
};
/** `siteId` tags the money-out with the site the pay was for. Optional, and the worker need not be assigned to it. */
const moneyOut = { ...money, accountId: z.string().optional(), siteId: z.string().optional(), funds: fundsChoice };

export const ledgerQuery = z.object({
  from: date.optional(),
  to: date.optional(),
  type: z.enum(["EARNING", "BONUS", "CASH_RETURNED", "CORRECTION", "ADVANCE", "PAYOUT"]).optional(),
});

export const advanceBody = z.object({ amount: paise, ...moneyOut });
export const bonusBody = z.object({
  amount: paise,
  bonusKind: z.enum(["FESTIVAL", "PERFORMANCE", "ATTENDANCE", "OTHER"]),
  /** true = hand the bonus over now: also records a payout of the same amount (and a pay slip). Default: wait for the next payout. */
  payNow: z.boolean().optional(),
  /** Only used with payNow. */
  payMode: payMode.optional(),
  accountId: z.string().optional(),
  siteId: z.string().optional(),
  funds: fundsChoice,
  ...money,
});
export const cashReturnedBody = z.object({ amount: paise, ...money });
export const correctionBody = z.object({ amount: signedPaise, reason: z.string().min(3).max(300), date: money.date });
export const payoutBody = z.object({
  mode: z.enum(["due", "full", "custom"]),
  /** Required for mode "custom". */
  amount: paise.optional(),
  payMode: payMode.optional(),
  ...moneyOut,
});
export const voidBody = z.object({ reason: z.string().min(3).max(300) });

// ── reports ─────────────────────────────────────────────────────────────────
export const summaryQuery = z.object({ from: date, to: date });
