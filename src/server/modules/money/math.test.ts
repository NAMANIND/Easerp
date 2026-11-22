import { describe, expect, it } from "vitest";
import { accountBalance, ageDays, fundPosition, payableStatus, todayIST, tracedStatus, wouldCycle } from "./math";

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
