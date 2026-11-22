import { describe, expect, it } from "vitest";
import { matchesPaymentFilter } from "./bill-status";

const doc = (status: "paid" | "partial" | "unpaid", outstanding: bigint, daysOverdue: number) => ({ status, outstanding, daysOverdue });

describe("matchesPaymentFilter", () => {
  it("matches by status", () => {
    expect(matchesPaymentFilter(doc("unpaid", 100n, 0), "unpaid")).toBe(true);
    expect(matchesPaymentFilter(doc("partial", 50n, 0), "partial")).toBe(true);
    expect(matchesPaymentFilter(doc("paid", 0n, 0), "paid")).toBe(true);
    expect(matchesPaymentFilter(doc("paid", 0n, 0), "unpaid")).toBe(false);
  });
  it("overdue needs money outstanding and past the due date", () => {
    expect(matchesPaymentFilter(doc("unpaid", 100n, 5), "overdue")).toBe(true);
    expect(matchesPaymentFilter(doc("partial", 10n, 1), "overdue")).toBe(true);
    expect(matchesPaymentFilter(doc("unpaid", 100n, 0), "overdue")).toBe(false);
    expect(matchesPaymentFilter(doc("paid", 0n, 9), "overdue")).toBe(false);
  });
  it("no document never matches", () => {
    expect(matchesPaymentFilter(null, "paid")).toBe(false);
  });
});
