import { describe, expect, it } from "vitest";
import { allocatePayment, applyCredit, docKey, type OpenDoc } from "./allocation";

const doc = (kind: "bill" | "challan", id: string, day: number, outstanding: bigint): OpenDoc => {
  const ref = { kind, id } as const;
  return { ref, key: docKey(ref), date: new Date(Date.UTC(2026, 0, day)), seq: day, outstanding };
};
const docs = [doc("bill", "b2", 20, 300n), doc("bill", "b1", 5, 500n), doc("challan", "c1", 10, 200n)];

describe("allocatePayment", () => {
  it("pays oldest first and reports leftover credit", () => {
    const r = allocatePayment(900n, docs, { mode: "oldest" });
    expect(r.parts.map((p) => [docKey(p.ref), p.amount])).toEqual([["bill:b1", 500n], ["challan:c1", 200n], ["bill:b2", 200n]]);
    expect(r.credit).toBe(0n);
    expect(allocatePayment(2000n, docs, { mode: "oldest" }).credit).toBe(1000n);
  });
  it("pays the chosen bill first, then oldest first", () => {
    const r = allocatePayment(400n, docs, { mode: "bill", billId: "b2" });
    expect(r.parts.map((p) => [docKey(p.ref), p.amount])).toEqual([["bill:b2", 300n], ["bill:b1", 100n]]);
  });
  it("ignores settled documents", () => {
    expect(allocatePayment(100n, [doc("bill", "x", 1, 0n)], { mode: "oldest" })).toEqual({ parts: [], credit: 100n });
  });
});

describe("applyCredit", () => {
  it("reduces the oldest documents", () => {
    const r = applyCredit(docs, 600n);
    expect(r.docs.map((d) => [d.key, d.outstanding])).toEqual([["bill:b1", 0n], ["challan:c1", 100n], ["bill:b2", 300n]]);
    expect(r.creditLeft).toBe(0n);
  });
});
