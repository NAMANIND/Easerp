import { describe, expect, it } from "vitest";
import { salesByCustomer, topItems } from "./report-math";

describe("salesByCustomer", () => {
  it("adds up bills per customer and sorts by total", () => {
    const out = salesByCustomer([
      { customerId: "a", name: "A", total: 100n }, { customerId: "b", name: "B", total: 500n }, { customerId: "a", name: "A", total: 250n },
    ]);
    expect(out.map((r) => [r.name, r.total, r.bills])).toEqual([["B", 500n, 1], ["A", 350n, 2]]);
  });
  it("respects the limit", () => {
    expect(salesByCustomer([{ customerId: "a", name: "A", total: 1n }, { customerId: "b", name: "B", total: 2n }], 1)).toHaveLength(1);
  });
});

describe("topItems", () => {
  it("groups the same item regardless of case and sorts by amount", () => {
    const out = topItems([
      { description: "Cement", qty: "10", amount: 4000n }, { description: "cement ", qty: "5", amount: 2000n }, { description: "Sand", qty: "2.5", amount: 9000n },
    ]);
    expect(out[0]).toMatchObject({ name: "Sand", amount: 9000n });
    expect(out[1]).toMatchObject({ name: "Cement", qty: 15, amount: 6000n });
  });
});
