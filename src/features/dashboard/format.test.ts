import { describe, expect, it } from "vitest";
import { bucketLabel, compactINR, percentChange } from "./format";

describe("dashboard formatting", () => {
  it("shortens rupees the Indian way", () => {
    expect(compactINR(850)).toBe("₹850");
    expect(compactINR(1500)).toBe("₹1.5K");
    expect(compactINR(125000)).toBe("₹1.3L");
    expect(compactINR(25000000)).toBe("₹2.5Cr");
    expect(compactINR(-45000)).toBe("-₹45K");
    expect(compactINR(0)).toBe("₹0");
  });
  it("percent change", () => {
    expect(percentChange(150, 100)).toBe(50);
    expect(percentChange(50, 100)).toBe(-50);
    expect(percentChange(10, 0)).toBeNull();
  });
  it("labels days and months", () => {
    expect(bucketLabel("2026-11-22")).toMatch(/22/);
    expect(bucketLabel("2026-11")).toMatch(/Nov/);
  });
});
