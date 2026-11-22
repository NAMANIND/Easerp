import { describe, expect, it } from "vitest";
import { spillAcrossFunds } from "./posting";

describe("spillAcrossFunds", () => {
  const funds = [
    { fundTxnId: "a", remaining: 50_000n },
    { fundTxnId: "b", remaining: 70_000n },
  ];
  it("uses the oldest fund first and spills into the next", () => {
    expect(spillAcrossFunds(80_000n, funds)).toEqual({
      parts: [{ fundTxnId: "a", amount: 50_000n }, { fundTxnId: "b", amount: 30_000n }],
      general: 0n,
    });
  });
  it("reports leftover as general funds", () => {
    expect(spillAcrossFunds(200_000n, funds).general).toBe(80_000n);
  });
  it("skips empty funds", () => {
    expect(spillAcrossFunds(10n, [{ fundTxnId: "x", remaining: 0n }, ...funds]).parts[0]?.fundTxnId).toBe("a");
  });
});
