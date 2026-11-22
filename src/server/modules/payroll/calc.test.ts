import { describe, expect, it } from "vitest";
import { dayEarning, dueDate, payoutLimits, rateOn, rateForDay, runningBalance, summarize, todayIST } from "./calc";

const d = (s: string) => new Date(`${s}T00:00:00Z`);
const base = { hoursPerDay: 8, overtimeMultiplier: 1 };

describe("dayEarning", () => {
  it("pays full, half and zero", () => {
    expect(dayEarning({ ...base, status: "PRESENT", ratePerDay: 80000n })).toBe(80000n);
    expect(dayEarning({ ...base, status: "HALF", ratePerDay: 80000n })).toBe(40000n);
    expect(dayEarning({ ...base, status: "ABSENT", ratePerDay: 80000n })).toBe(0n);
    expect(dayEarning({ ...base, status: "PENDING", ratePerDay: 80000n })).toBe(0n);
  });
  it("adds overtime at rate / hours x multiplier", () => {
    expect(dayEarning({ ...base, status: "PRESENT", ratePerDay: 80000n, overtimeHours: 2 })).toBe(100000n);
    expect(dayEarning({ hoursPerDay: 8, overtimeMultiplier: 1.5, status: "PRESENT", ratePerDay: 80000n, overtimeHours: 2 })).toBe(110000n);
  });
  it("gives no overtime on absent days", () => {
    expect(dayEarning({ ...base, status: "ABSENT", ratePerDay: 80000n, overtimeHours: 3 })).toBe(0n);
  });
  it("rounds half up on odd rates", () => {
    expect(dayEarning({ ...base, status: "HALF", ratePerDay: 10001n })).toBe(5001n);
  });
});

describe("dueDate", () => {
  it("daily is the day itself", () => expect(dueDate("DAILY", d("2026-11-18"), 6)).toEqual(d("2026-11-18")));
  it("weekly is the next week-end day on or after (Sat = 6)", () => {
    expect(dueDate("WEEKLY", d("2026-11-18"), 6)).toEqual(d("2026-11-21")); // Wed -> Sat
    expect(dueDate("WEEKLY", d("2026-11-21"), 6)).toEqual(d("2026-11-21")); // Sat -> same day
    expect(dueDate("WEEKLY", d("2026-11-22"), 6)).toEqual(d("2026-11-28")); // Sun -> next Sat
  });
  it("monthly is the last day of the month", () => {
    expect(dueDate("MONTHLY", d("2026-02-10"), 6)).toEqual(d("2026-02-28"));
    expect(dueDate("MONTHLY", d("2026-12-31"), 6)).toEqual(d("2026-12-31"));
  });
});

describe("rateOn", () => {
  const rates = [
    { ratePerDay: 70000n, effectiveFrom: d("2026-01-01") },
    { ratePerDay: 80000n, effectiveFrom: d("2026-06-01") },
  ];
  it("picks the latest rate in force", () => {
    expect(rateOn(rates, d("2026-05-31"))?.ratePerDay).toBe(70000n);
    expect(rateOn(rates, d("2026-06-01"))?.ratePerDay).toBe(80000n);
    expect(rateOn(rates, d("2025-12-31"))).toBeNull();
  });
});

describe("summarize / payoutLimits", () => {
  const today = d("2026-11-20");
  const entries = [
    { type: "EARNING" as const, amount: 80000n, dueOn: d("2026-11-14"), voidedAt: null },
    { type: "EARNING" as const, amount: 80000n, dueOn: d("2026-11-21"), voidedAt: null }, // upcoming
    { type: "ADVANCE" as const, amount: -30000n, dueOn: null, voidedAt: null },
    { type: "BONUS" as const, amount: 99999n, dueOn: null, voidedAt: new Date() }, // voided: ignored
  ];
  const s = summarize(entries, today);
  it("separates upcoming from payable", () => {
    expect(s).toEqual({ balance: 130000n, upcoming: 80000n, toPayNow: 50000n });
  });
  it("limits wages by mode", () => {
    expect(payoutLimits("due", s)).toEqual({ amount: 50000n, max: 50000n });
    expect(payoutLimits("full", s)).toEqual({ amount: 130000n, max: 130000n });
    expect(payoutLimits("custom", s, 70000n)).toEqual({ amount: 70000n, max: 130000n });
  });
  it("never offers a payout when the worker owes us", () => {
    const owes = summarize([{ type: "ADVANCE", amount: -5000n, dueOn: null, voidedAt: null }], today);
    expect(payoutLimits("due", owes).max).toBe(0n);
    expect(payoutLimits("full", owes).max).toBe(0n);
  });
});

describe("runningBalance", () => {
  it("skips voided rows", () => {
    const rows = runningBalance([
      { amount: 100n, voidedAt: null },
      { amount: -40n, voidedAt: new Date() },
      { amount: -10n, voidedAt: null },
    ]);
    expect(rows.map((r) => r.balanceAfter)).toEqual([100n, 100n, 90n]);
  });
});

describe("todayIST", () => {
  it("rolls to the next day after 18:30 UTC", () => {
    expect(todayIST(new Date("2026-11-20T19:00:00Z"))).toEqual(d("2026-11-21"));
    expect(todayIST(new Date("2026-11-20T10:00:00Z"))).toEqual(d("2026-11-20"));
  });
});

describe("rateForDay", () => {
  const rates = [{ ratePerDay: 70000n, effectiveFrom: new Date("2026-06-01") }, { ratePerDay: 80000n, effectiveFrom: new Date("2026-07-01") }];
  it("uses the first rate for days before it started", () => {
    expect(rateForDay(rates, new Date("2026-01-15"))?.ratePerDay).toBe(70000n);
  });
  it("still picks the rate in force on later days", () => {
    expect(rateForDay(rates, new Date("2026-07-05"))?.ratePerDay).toBe(80000n);
  });
  it("is null when there are no rates at all", () => {
    expect(rateForDay([], new Date("2026-01-15"))).toBeNull();
  });
});
