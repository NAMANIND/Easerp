import { describe, expect, it } from "vitest";
import { txnsToCsv } from "./csv";
import type { Txn } from "../types";

const t = (over: Partial<Txn>): Txn => ({
  id: "1", direction: "OUT", amount: "123450", date: "2026-11-22T00:00:00.000Z", createdAt: "2026-11-22T10:30:00.000Z", note: null, counterpartyName: null, source: "MANUAL",
  voidedAt: null, voidReason: null, account: { id: "a", name: "Cash in hand" }, toAccount: null, category: null, fund: null,
  derived: { traced: "0", tracedStatus: "NOT_TRACED" }, ...over,
});

describe("txnsToCsv", () => {
  it("writes rupees and a header", () => {
    const [head, row] = txnsToCsv([t({ counterpartyName: "Verma Steel", category: { id: "c", name: "Materials" } })]).split("\n");
    expect(head).toContain("Amount");
    expect(row).toContain("1234.50");
    expect(row).toContain("Verma Steel");
  });
  it("quotes commas and quotes", () => {
    expect(txnsToCsv([t({ note: 'Cement, "50kg"' })])).toContain('"Cement, ""50kg"""');
  });
  it("marks voided rows", () => {
    expect(txnsToCsv([t({ voidedAt: "2026-11-22", voidReason: "wrong" })])).toContain("yes: wrong");
  });
});
