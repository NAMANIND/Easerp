import { describe, expect, it } from "vitest";
import { blankLine, isValidLine, paiseToRupees, pricingBody } from "./edit-helpers";

describe("paiseToRupees", () => {
  it("formats whole and fractional rupees", () => {
    expect(paiseToRupees("38000")).toBe("380");
    expect(paiseToRupees("38050")).toBe("380.5");
    expect(paiseToRupees("38005")).toBe("380.05");
    expect(paiseToRupees(0n)).toBe("0");
  });
});

describe("pricingBody", () => {
  const base = { mode: "none" as const, discount: "", extras: [], roundOff: true, placeOfSupply: "", gst: true };
  it("keeps only complete lines and converts rupees to paise strings", () => {
    const body = pricingBody({ ...base, lines: [{ ...blankLine(), description: "Cement", qty: "10", rate: "380", gstRate: "28", hsn: "2523" }, blankLine()] });
    expect(body.items).toEqual([{ description: "Cement", qty: "10", unit: "nos", rate: "38000", hsn: "2523", discountPct: null, gstRate: 28 }]);
  });
  it("drops GST fields on a simple bill", () => {
    const body = pricingBody({ ...base, gst: false, lines: [{ ...blankLine(), description: "Labour", rate: "500", gstRate: "18", hsn: "9954" }] });
    expect(body.items[0]).not.toHaveProperty("gstRate");
    expect(body.items[0]).not.toHaveProperty("hsn");
  });
  it("sends either a percent or a fixed discount, never both", () => {
    const line = [{ ...blankLine(), description: "A", rate: "100" }];
    expect(pricingBody({ ...base, lines: line, mode: "pct", discount: "5" })).toMatchObject({ discountPct: 5, discountAmt: null });
    expect(pricingBody({ ...base, lines: line, mode: "amt", discount: "20.5" })).toMatchObject({ discountPct: null, discountAmt: "2050" });
    expect(pricingBody({ ...base, lines: line })).toMatchObject({ discountPct: null, discountAmt: null });
  });
  it("includes extra charges with their own GST", () => {
    const body = pricingBody({ ...base, lines: [{ ...blankLine(), description: "A", rate: "1" }], extras: [{ label: "Transport", amount: "500", gstRate: "18" }, { label: "", amount: "5", gstRate: "" }] });
    expect(body.extraCharges).toEqual([{ label: "Transport", amount: "50000", gstRate: 18 }]);
  });
  it("validates a line", () => {
    expect(isValidLine({ ...blankLine(), description: "x", rate: "1" })).toBe(true);
    expect(isValidLine({ ...blankLine(), rate: "1" })).toBe(false);
  });
});
