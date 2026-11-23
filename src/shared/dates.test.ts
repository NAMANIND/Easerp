import { describe, expect, it } from "vitest";

import { dateTime, shortTime } from "./dates";
describe("date and time", () => {
  const at = (h: number, m: number, d = 23) => new Date(2026, 10, d, h, m).toISOString();
  it("shows the time of day in 12-hour form", () => { expect(shortTime(at(16, 18))).toBe("4:18 pm"); expect(shortTime(at(9, 5))).toBe("9:05 am"); });
  it("same day: date, then time", () => expect(dateTime("2026-11-23", at(16, 18))).toBe("23 Nov, 4:18 pm"));
  it("backdated: keeps both the entry date and when it was entered", () => expect(dateTime("2026-11-20", at(16, 18))).toBe("20 Nov · entered 23 Nov, 4:18 pm"));
  it("no timestamp: date only", () => expect(dateTime("2026-11-20")).toBe("20 Nov"));
});
