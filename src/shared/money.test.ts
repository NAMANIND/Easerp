import { describe, expect, it } from "vitest";
import { formatINR, toPaise } from "./money";

describe("money", () => {
  it("parses rupees to paise", () => {
    expect(toPaise("1234.5")).toBe(123450n);
    expect(toPaise("1,00,000")).toBe(10000000n);
    expect(() => toPaise("1.234")).toThrow();
  });
  it("formats with Indian grouping", () => {
    expect(formatINR(12345678n)).toBe("₹1,23,456.78");
    expect(formatINR(500000n)).toBe("₹5,000");
    expect(formatINR(-250n)).toBe("-₹2.50");
  });
});
