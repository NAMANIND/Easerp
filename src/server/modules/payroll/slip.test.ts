import { describe, expect, it } from "vitest";
import { buildSlip, type SlipRow } from "./slip";

const d = (s: string) => new Date(s + "T00:00:00Z");
let n = 0;
const row = (type: SlipRow["type"], amount: number, date: string, extra: Partial<SlipRow> = {}): SlipRow => ({
  id: `r${n++}`, type, amount: BigInt(amount), date: d(date), note: null, bonusKind: null, voidedAt: null, payoutId: null, ...extra,
});

describe("buildSlip", () => {
  it("lists everything since the previous payout with running balances", () => {
    const rows = [
      row("EARNING", 80000, "2026-11-01"),
      row("PAYOUT", -80000, "2026-11-02", { payoutId: "p1" }),
      row("EARNING", 80000, "2026-11-03"),
      row("ADVANCE", -30000, "2026-11-04"),
      row("BONUS", 10000, "2026-11-05"),
      row("PAYOUT", -60000, "2026-11-06", { payoutId: "p2" }),
    ];
    const s = buildSlip(rows, "p2")!;
    expect(s.openingBalance).toBe(0n);
    expect(s.lines.map((l) => [l.type, l.balanceAfter])).toEqual([["EARNING", 80000n], ["ADVANCE", 50000n], ["BONUS", 60000n]]);
    expect(s.balanceBefore).toBe(60000n);
    expect(s.amountPaid).toBe(60000n);
    expect(s.balanceAfter).toBe(0n);
  });

  it("starts from zero for the first payout and shows a part payment's remainder", () => {
    const rows = [row("EARNING", 100000, "2026-11-01"), row("PAYOUT", -40000, "2026-11-02", { payoutId: "p1" })];
    const s = buildSlip(rows, "p1")!;
    expect(s.lines).toHaveLength(1);
    expect(s.balanceAfter).toBe(60000n);
  });

  it("skips voided entries and ignores a voided earlier payout", () => {
    const rows = [
      row("EARNING", 50000, "2026-11-01"),
      row("PAYOUT", -50000, "2026-11-02", { payoutId: "p0", voidedAt: d("2026-11-02") }),
      row("ADVANCE", -9999, "2026-11-03", { voidedAt: d("2026-11-03") }),
      row("PAYOUT", -50000, "2026-11-04", { payoutId: "p1" }),
    ];
    const s = buildSlip(rows, "p1")!;
    expect(s.lines.map((l) => l.type)).toEqual(["EARNING"]);
    expect(s.balanceBefore).toBe(50000n);
    expect(s.balanceAfter).toBe(0n);
  });

  it("marks a voided slip and returns null for an unknown payout", () => {
    const rows = [row("EARNING", 10000, "2026-11-01"), row("PAYOUT", -10000, "2026-11-02", { payoutId: "p1", voidedAt: d("2026-11-03") })];
    expect(buildSlip(rows, "p1")!.voided).toBe(true);
    expect(buildSlip(rows, "nope")).toBeNull();
  });

  it("an advance larger than earnings leaves a negative balance after the slip", () => {
    const rows = [row("ADVANCE", -50000, "2026-11-01"), row("EARNING", 20000, "2026-11-02"), row("PAYOUT", -0, "2026-11-03", { payoutId: "p1" })];
    expect(buildSlip(rows, "p1")!.balanceBefore).toBe(-30000n);
  });

  it("a bonus paid now nets to zero: the balance is the same after the slip as before the bonus", () => {
    const rows = [
      row("EARNING", 100000, "2026-11-01"),
      row("BONUS", 10000, "2026-11-02"),
      row("PAYOUT", -10000, "2026-11-02", { payoutId: "p1" }),
    ];
    const s = buildSlip(rows, "p1")!;
    expect(s.lines.map((l) => l.type)).toEqual(["EARNING", "BONUS"]);
    expect(s.balanceBefore).toBe(110000n);
    expect(s.amountPaid).toBe(10000n);
    expect(s.balanceAfter).toBe(100000n);
  });
});
