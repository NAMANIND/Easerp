import { describe, expect, it } from "vitest";
import { accountBalance, ageDays, canEditAmount, currentMonthRange, fundPosition, payableStatus, rankTotals, todayIST, tracedStatus, wouldCycle } from "./math";

describe("accountBalance", () => {
  const rows = [
    { direction: "IN" as const, accountId: "bank", toAccountId: null, amount: 100_000n },
    { direction: "OUT" as const, accountId: "bank", toAccountId: null, amount: 30_000n },
    { direction: "TRANSFER" as const, accountId: "bank", toAccountId: "cash", amount: 20_000n },
    { direction: "OUT" as const, accountId: "cash", toAccountId: null, amount: 5_000n },
  ];
  it("adds IN, subtracts OUT", () => expect(accountBalance("bank", 10_000n, rows)).toBe(10_000n + 100_000n - 30_000n - 20_000n));
  it("transfers move money between accounts", () => expect(accountBalance("cash", 0n, rows)).toBe(20_000n - 5_000n));
});

describe("tracedStatus", () => {
  it("classifies", () => {
    expect(tracedStatus(100n, 0n)).toBe("NOT_TRACED");
    expect(tracedStatus(100n, 40n)).toBe("PARTLY");
    expect(tracedStatus(100n, 100n)).toBe("TRACED");
  });
});

describe("fundPosition", () => {
  it("reports remaining and finished", () => {
    expect(fundPosition(50_000n, 20_000n)).toEqual({ remaining: 30_000n, finished: false, spentPct: 40 });
    expect(fundPosition(50_000n, 50_000n).finished).toBe(true);
  });
});

describe("payableStatus", () => {
  it("derives from paid", () => {
    expect(payableStatus(100n, 0n)).toBe("OPEN");
    expect(payableStatus(100n, 99n)).toBe("PARTIAL");
    expect(payableStatus(100n, 100n)).toBe("PAID");
  });
});

describe("dates", () => {
  it("ageDays counts whole days", () => expect(ageDays(new Date("2026-11-10T00:00:00Z"), new Date("2026-11-22T10:00:00Z"))).toBe(12));
  it("todayIST uses the Indian calendar date", () => {
    // 20:00 UTC on the 21st is already the 22nd in India
    expect(todayIST(new Date("2026-11-21T20:00:00Z")).toISOString()).toBe("2026-11-22T00:00:00.000Z");
  });
});

describe("wouldCycle", () => {
  const edges = [{ parent: "a", child: "b" }, { parent: "b", child: "c" }];
  it("detects a cycle", () => expect(wouldCycle(edges, "c", "a")).toBe(true));
  it("allows a new branch", () => expect(wouldCycle(edges, "a", "d")).toBe(false));
});

describe("rankTotals", () => {
  it("merges the same key and sorts biggest first", () => {
    const r = rankTotals([{ key: "a", name: "A", amount: 10n }, { key: "b", name: "B", amount: 50n }, { key: "a", name: "A", amount: 15n }]);
    expect(r.map((x) => [x.name, x.amount])).toEqual([["B", 50n], ["A", 25n]]);
  });
  it("folds the tail into Others", () => {
    const rows = Array.from({ length: 5 }, (_, i) => ({ key: `k${i}`, name: `K${i}`, amount: BigInt(100 - i) }));
    const r = rankTotals(rows, 3);
    expect(r).toHaveLength(4);
    expect(r[3]).toEqual({ key: "others", name: "Others", amount: 97n + 96n });
  });
  it("groups rows without a key by name", () => {
    expect(rankTotals([{ key: null, name: "No category", amount: 5n }, { key: null, name: "No category", amount: 7n }])).toEqual([{ key: null, name: "No category", amount: 12n }]);
  });
});

describe("canEditAmount", () => {
  it("allows a manual, unlinked entry", () => expect(canEditAmount({ source: "MANUAL", linkCount: 0 })).toBe(true));
  it("blocks linked, module-made and payable payments", () => {
    expect(canEditAmount({ source: "MANUAL", linkCount: 1 })).toBe(false);
    expect(canEditAmount({ source: "PAYROLL", linkCount: 0 })).toBe(false);
    expect(canEditAmount({ source: "MANUAL", linkCount: 0, payableId: "p" })).toBe(false);
  });
});

describe("currentMonthRange", () => {
  it("runs from the 1st to today", () => {
    const r = currentMonthRange(new Date("2026-11-22T10:00:00Z"));
    expect(r.from.toISOString().slice(0, 10)).toBe("2026-11-01");
    expect(r.to.toISOString().slice(0, 10)).toBe("2026-11-22");
  });
});
