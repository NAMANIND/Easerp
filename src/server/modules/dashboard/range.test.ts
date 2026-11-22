import { describe, expect, it } from "vitest";
import { addTo, resolveRange, sum, zeroed } from "./range";

describe("resolveRange", () => {
  it("30 days ends today and the previous window is the 30 days before", () => {
    const r = resolveRange("30d", "2026-11-22");
    expect(r.keys).toHaveLength(30);
    expect(r.keys[0]).toBe("2026-10-24");
    expect(r.keys.at(-1)).toBe("2026-11-22");
    expect(r.prevEnd).toBe("2026-10-23");
    expect(r.prevStart).toBe("2026-09-24");
    expect(r.granularity).toBe("day");
  });
  it("12 months gives 12 month buckets ending this month, and a previous year", () => {
    const r = resolveRange("12m", "2026-11-22");
    expect(r.granularity).toBe("month");
    expect(r.keys).toEqual(["2025-12", "2026-01", "2026-02", "2026-03", "2026-04", "2026-05", "2026-06", "2026-07", "2026-08", "2026-09", "2026-10", "2026-11"]);
    expect(r.start).toBe("2025-12-01");
    expect(r.prevEnd).toBe("2025-11-30");
    expect(r.prevStart).toBe("2024-12-01");
  });
  it("handles a year boundary and 7 days", () => {
    const r = resolveRange("7d", "2027-01-03");
    expect(r.keys[0]).toBe("2026-12-28");
    expect(r.keys).toHaveLength(7);
  });
});

describe("bucketing", () => {
  it("adds into the matching bucket and ignores dates outside the window", () => {
    const r = resolveRange("7d", "2026-11-22");
    const acc = zeroed(r.keys);
    addTo(acc, new Date("2026-11-22T00:00:00Z"), 500n, r.granularity);
    addTo(acc, "2026-11-22", 250n, r.granularity);
    addTo(acc, "2026-01-01", 999n, r.granularity); // outside
    expect(acc.get("2026-11-22")).toBe(750n);
    expect(sum(acc)).toBe(750n);
  });
  it("groups by month", () => {
    const r = resolveRange("12m", "2026-11-22");
    const acc = zeroed(r.keys);
    addTo(acc, "2026-11-02", 100n, r.granularity);
    addTo(acc, "2026-11-20", 200n, r.granularity);
    expect(acc.get("2026-11")).toBe(300n);
  });
});
