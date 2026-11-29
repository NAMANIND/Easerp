import { describe, expect, it } from "vitest";
import { fundStatementText } from "./share";
import type { FundStatement } from "./types";

const base: FundStatement = {
  fund: { id: "f", name: "Instalment 1", type: "PROJECT_ADVANCE", contract: { id: "c", name: "Gupta Villa" } },
  source: { id: "t1", amount: "19000000", date: "2026-10-27", createdAt: "2026-10-27T09:00:00.000Z", counterpartyName: "Gupta Associates", account: { id: "a1", name: "HDFC" } },
  received: "19000000", spent: "8866400", remaining: "10133600", spentPct: 46.66,
  expenses: [{ id: "e1", amount: "5000000", amountFromFund: "5000000", date: "2026-11-02", createdAt: "2026-11-02T10:30:00.000Z", counterpartyName: "Sharma Cement", category: { name: "Materials" }, note: null }],
  untraced: { count: 0, amount: "0" },
};

describe("fundStatementText", () => {
  it("lists the fund, totals and every expense", () => {
    const t = fundStatementText(base);
    expect(t).toContain("Fund: Instalment 1 (Gupta Villa)");
    expect(t).toContain("Received ₹1,90,000");
    expect(t).toContain("Left ₹1,01,336");
    expect(t).toContain("Sharma Cement  ₹50,000");
  });
  it("mentions untraced expenses only when there are some", () => {
    expect(fundStatementText(base)).not.toContain("not traced");
    expect(fundStatementText({ ...base, untraced: { count: 2, amount: "100" } })).toContain("2 expense(s) are not traced");
  });
});
