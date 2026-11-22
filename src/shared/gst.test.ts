import { describe, expect, it } from "vitest";
import { checkGstin, computeBill, gstinChecksumChar, roundDiv, taxModeFor } from "./gst";

const mk = (first14: string) => first14 + gstinChecksumChar(first14);

describe("GSTIN", () => {
  it("accepts a well-formed GSTIN and reads state + PAN", () => {
    const g = mk("27AAPFU0939F1Z");
    const r = checkGstin(g);
    expect(r).toMatchObject({ valid: true, stateCode: "27", stateName: "Maharashtra", pan: "AAPFU0939F" });
  });
  it("validates a published GSTIN", () => {
    expect(checkGstin("27AAPFU0939F1ZV").valid).toBe(true);
  });
  it("rejects bad length, shape, state and check digit", () => {
    expect(checkGstin("27AAPFU0939F1Z").valid).toBe(false);
    expect(checkGstin("2AAAPFU0939F1ZV").valid).toBe(false);
    expect(checkGstin(mk("99AAPFU0939F1Z")).valid).toBe(false);
    expect(checkGstin("27AAPFU0939F1ZA").valid).toBe(false);
  });
});

describe("taxModeFor", () => {
  it("splits within a state and uses IGST across states", () => {
    expect(taxModeFor("27", "27")).toBe("CGST_SGST");
    expect(taxModeFor("27", "29")).toBe("IGST");
    expect(taxModeFor(null, "29")).toBe("NONE");
  });
});

describe("computeBill", () => {
  it("computes CGST + SGST on lines with a line discount", () => {
    const r = computeBill({
      taxMode: "CGST_SGST",
      lines: [{ qty: "10", rate: 10000n, discountPct: 10, gstRate: 18, hsn: "6907" }],
    });
    // gross 1000.00, discount 100.00, taxable 900.00, tax 162.00
    expect(r.lines[0]).toMatchObject({ gross: 100000n, discount: 10000n, taxable: 90000n, tax: 16200n, amount: 106200n });
    expect(r.cgst).toBe(8100n);
    expect(r.sgst).toBe(8100n);
    expect(r.total).toBe(106200n);
    expect(r.hsnSummary).toHaveLength(1);
  });
  it("uses IGST across states and rounds the total", () => {
    const r = computeBill({ taxMode: "IGST", lines: [{ qty: "1", rate: 12345n, gstRate: 5 }], autoRoundOff: true });
    expect(r.igst).toBe(617n);
    expect(r.cgst).toBe(0n);
    expect(r.total % 100n).toBe(0n);
    expect(r.total).toBe(r.taxableValue + r.igst + r.roundOff);
  });
  it("spreads a bill discount over lines and adds taxed extra charges", () => {
    const r = computeBill({
      taxMode: "CGST_SGST",
      lines: [{ qty: "1", rate: 60000n, gstRate: 18 }, { qty: "1", rate: 40000n, gstRate: 18 }],
      discountAmt: 10000n,
      extraCharges: [{ label: "Transport", amount: 5000n, gstRate: 18 }],
    });
    expect(r.discountAmt).toBe(10000n);
    expect(r.lines.reduce((s, l) => s + l.taxable, 0n)).toBe(90000n);
    expect(r.taxableValue).toBe(95000n);
    expect(r.cgst + r.sgst).toBe(r.lines.reduce((s, l) => s + l.tax, 0n) + r.extras[0]!.tax);
  });
  it("ignores tax rates on simple bills", () => {
    const r = computeBill({ taxMode: "NONE", lines: [{ qty: "2", rate: 5000n, gstRate: 18 }] });
    expect(r.total).toBe(10000n);
    expect(r.cgst + r.sgst + r.igst).toBe(0n);
  });
  it("rounds half up in both directions", () => {
    expect(roundDiv(5n, 2n)).toBe(3n);
    expect(roundDiv(-5n, 2n)).toBe(-3n);
  });
});
