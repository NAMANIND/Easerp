import { describe, expect, it } from "vitest";
import { slipText, statementText } from "./statement-text";

describe("statementText", () => {
  it("lists entries with balances and says who owes whom", () => {
    const t = statementText({
      worker: "Ramesh", business: "Sharma Builders", range: "All",
      rows: [
        { type: "EARNING", amount: "80000", date: "2026-11-10", note: null, balanceAfter: "80000", voidedAt: null },
        { type: "ADVANCE", amount: "-30000", date: "2026-11-11", note: "walk-in", balanceAfter: "50000", voidedAt: null },
        { type: "BONUS", amount: "9999", date: "2026-11-12", note: null, balanceAfter: "59999", voidedAt: "2026-11-12" },
      ],
      balance: "50000",
    });
    expect(t).toContain("Day earning");
    expect(t).toContain("Advance (walk-in)");
    expect(t).not.toContain("Bonus"); // voided entries are left out
    expect(t).toContain("We owe Ramesh: ₹500");
  });
  it("says the worker owes when the balance is negative", () => {
    expect(statementText({ worker: "Gopal", range: "Nov", rows: [], balance: "-20000" })).toContain("Gopal owes: ₹200");
  });
});

describe("slipText", () => {
  it("shows before, paid and after", () => {
    const t = slipText({ business: "B", slipNo: "PS-0001", date: "2026-11-22", worker: "R", lines: [], balanceBefore: "100000", amountPaid: "40000", balanceAfter: "60000" });
    expect(t).toContain("Balance before: ₹1,000");
    expect(t).toContain("Paid now: ₹400");
    expect(t).toContain("Balance after: ₹600");
  });
});
