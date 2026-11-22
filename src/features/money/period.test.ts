import { describe, expect, it } from "vitest";
import { monthBounds, monthRangeOf } from "./period";

describe("period", () => {
  const now = new Date(2026, 10, 22); // 22 Nov 2026
  it("this month runs to today", () => expect(monthBounds(0, now)).toEqual({ from: "2026-11-01", to: "2026-11-22" }));
  it("last month is the whole previous month", () => expect(monthBounds(1, now)).toEqual({ from: "2026-10-01", to: "2026-10-31" }));
  it("crosses a year boundary", () => expect(monthBounds(1, new Date(2027, 0, 5))).toEqual({ from: "2026-12-01", to: "2026-12-31" }));
  it("reads a YYYY-MM month, including February", () => {
    expect(monthRangeOf("2026-02")).toEqual({ from: "2026-02-01", to: "2026-02-28" });
    expect(monthRangeOf("2028-02").to).toBe("2028-02-29");
  });
});
