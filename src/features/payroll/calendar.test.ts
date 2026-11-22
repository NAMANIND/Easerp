import { describe, expect, it } from "vitest";
import { dayTone, monthGrid, periodRange, shiftMonth } from "./calendar";

describe("calendar helpers", () => {
  it("shifts months across a year boundary", () => {
    expect(shiftMonth("2026-12", 1)).toBe("2027-01");
    expect(shiftMonth("2026-01", -1)).toBe("2025-12");
  });

  it("builds a Monday-first grid with leading blanks", () => {
    const g = monthGrid("2026-11"); // 1 Nov 2026 is a Sunday → 6 blanks
    expect(g.slice(0, 6).every((c) => c === null)).toBe(true);
    expect(g[6]).toBe("2026-11-01");
    expect(g.filter(Boolean)).toHaveLength(30);
  });

  it("picks one tone for a day with several sites", () => {
    expect(dayTone([])).toBe("none");
    expect(dayTone(["PENDING"])).toBe("pending");
    expect(dayTone(["ABSENT"])).toBe("absent");
    expect(dayTone(["HALF"])).toBe("half");
    expect(dayTone(["HALF", "HALF"])).toBe("present");
    expect(dayTone(["PRESENT", "ABSENT"])).toBe("present");
  });
});

describe("periodRange (week ends Saturday = 6)", () => {
  it("mid-week: this week starts the Sunday after the last Saturday", () => {
    expect(periodRange("this_week", "2026-11-18", 6)).toEqual({ from: "2026-11-15", to: "2026-11-18" }); // Wed
    expect(periodRange("last_week", "2026-11-18", 6)).toEqual({ from: "2026-11-08", to: "2026-11-14" });
  });
  it("on the week-end day itself the week ends today", () => {
    expect(periodRange("this_week", "2026-11-21", 6)).toEqual({ from: "2026-11-15", to: "2026-11-21" });
  });
  it("months stop at today", () => {
    expect(periodRange("this_month", "2026-11-18", 6)).toEqual({ from: "2026-11-01", to: "2026-11-18" });
    expect(periodRange("last_month", "2026-11-18", 6)).toEqual({ from: "2026-10-01", to: "2026-10-31" });
  });
  it("honours a different week-end day (Sunday = 0)", () => {
    expect(periodRange("this_week", "2026-11-18", 0)).toEqual({ from: "2026-11-16", to: "2026-11-18" });
  });
});
