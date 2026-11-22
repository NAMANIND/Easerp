import { describe, expect, it } from "vitest";
import { fiscalYear, formatSeriesNumber } from "./numbering";

describe("numbering", () => {
  it("names the Indian financial year", () => {
    expect(fiscalYear(new Date("2026-03-31T00:00:00Z"))).toBe("2025-26");
    expect(fiscalYear(new Date("2026-04-01T00:00:00Z"))).toBe("2026-27");
    expect(fiscalYear(new Date("2099-12-01T00:00:00Z"))).toBe("2099-00");
  });
  it("formats plain and yearly numbers", () => {
    expect(formatSeriesNumber({ prefix: "INV-", padding: 4, resetYearly: false }, 7, "2026-27")).toBe("INV-0007");
    expect(formatSeriesNumber({ prefix: "", padding: 4, resetYearly: true }, 1, "2026-27")).toBe("2026-27/0001");
  });
});
