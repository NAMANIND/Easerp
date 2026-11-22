/**
 * GST helpers: GSTIN validation, state/PAN extraction, and the bill calculator.
 * Pure functions on BigInt paise. No database, no dates: easy to test.
 */

export const STATE_CODES: Record<string, string> = {
  "01": "Jammu & Kashmir", "02": "Himachal Pradesh", "03": "Punjab", "04": "Chandigarh", "05": "Uttarakhand",
  "06": "Haryana", "07": "Delhi", "08": "Rajasthan", "09": "Uttar Pradesh", "10": "Bihar", "11": "Sikkim",
  "12": "Arunachal Pradesh", "13": "Nagaland", "14": "Manipur", "15": "Mizoram", "16": "Tripura",
  "17": "Meghalaya", "18": "Assam", "19": "West Bengal", "20": "Jharkhand", "21": "Odisha", "22": "Chhattisgarh",
  "23": "Madhya Pradesh", "24": "Gujarat", "26": "Dadra & Nagar Haveli and Daman & Diu", "27": "Maharashtra",
  "29": "Karnataka", "30": "Goa", "31": "Lakshadweep", "32": "Kerala", "33": "Tamil Nadu", "34": "Puducherry",
  "35": "Andaman & Nicobar Islands", "36": "Telangana", "37": "Andhra Pradesh", "38": "Ladakh", "97": "Other Territory",
};

const CHARSET = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const GSTIN_SHAPE = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

/** The 15th character of a GSTIN, computed from the first 14. */
export function gstinChecksumChar(first14: string): string {
  let sum = 0;
  for (let i = 0; i < 14; i++) {
    const v = CHARSET.indexOf(first14[i]!);
    const prod = v * (i % 2 === 0 ? 1 : 2);
    sum += Math.floor(prod / 36) + (prod % 36);
  }
  return CHARSET[(36 - (sum % 36)) % 36]!;
}

export type GstinCheck = { valid: true; stateCode: string; stateName: string; pan: string } | { valid: false; reason: string };

export function checkGstin(input: string): GstinCheck {
  const g = input.trim().toUpperCase();
  if (g.length !== 15) return { valid: false, reason: "GSTIN must be 15 characters" };
  if (!GSTIN_SHAPE.test(g)) return { valid: false, reason: "GSTIN format is not valid" };
  const stateCode = g.slice(0, 2);
  const stateName = STATE_CODES[stateCode];
  if (!stateName) return { valid: false, reason: "GSTIN has an unknown state code" };
  if (gstinChecksumChar(g.slice(0, 14)) !== g[14]) return { valid: false, reason: "GSTIN check digit does not match" };
  return { valid: true, stateCode, stateName, pan: g.slice(2, 12) };
}

export const isValidGstin = (g: string) => checkGstin(g).valid;

// ── bill calculator ─────────────────────────────────────────────────────────
export type TaxMode = "NONE" | "CGST_SGST" | "IGST";

/** CGST+SGST when the supplier's state equals the place of supply, otherwise IGST. */
export function taxModeFor(supplierState: string | null | undefined, placeOfSupply: string | null | undefined): TaxMode {
  if (!supplierState || !placeOfSupply) return "NONE";
  return supplierState === placeOfSupply ? "CGST_SGST" : "IGST";
}

export interface LineInput {
  /** Decimal string with up to 3 decimals, e.g. "2.5". */
  qty: string;
  rate: bigint;
  hsn?: string | null;
  discountPct?: number | null;
  gstRate?: number | null;
}
export interface ExtraChargeInput { label: string; amount: bigint; gstRate?: number | null }

export interface ComputeInput {
  taxMode: TaxMode;
  lines: LineInput[];
  /** Bill-level discount: a fixed amount wins over a percentage. */
  discountAmt?: bigint | null;
  discountPct?: number | null;
  extraCharges?: ExtraChargeInput[];
  /** Round the grand total to the nearest rupee. */
  autoRoundOff?: boolean;
}

export interface ComputedLine { gross: bigint; discount: bigint; taxable: bigint; gstRate: number; tax: bigint; amount: bigint }
export interface HsnRow { hsn: string; gstRate: number; taxable: bigint; tax: bigint; cgst: bigint; sgst: bigint; igst: bigint }
export interface ComputedBill {
  taxMode: TaxMode;
  lines: ComputedLine[];
  extras: { label: string; taxable: bigint; gstRate: number; tax: bigint; amount: bigint }[];
  subtotal: bigint; // after line discounts, before bill discount
  discountAmt: bigint;
  taxableValue: bigint;
  cgst: bigint; sgst: bigint; igst: bigint;
  roundOff: bigint;
  total: bigint;
  hsnSummary: HsnRow[];
}

const bp = (pct: number | null | undefined) => BigInt(Math.round((pct ?? 0) * 100));

/** Round-half-up integer division, correct for negatives. */
export function roundDiv(a: bigint, b: bigint): bigint {
  const neg = a < 0n !== b < 0n;
  const x = a < 0n ? -a : a;
  const y = b < 0n ? -b : b;
  const q = (2n * x + y) / (2n * y);
  return neg ? -q : q;
}

export function qtyMilli(qty: string): bigint {
  const [i, f = ""] = qty.split(".");
  return BigInt(i || "0") * 1000n + BigInt(f.padEnd(3, "0").slice(0, 3));
}

export function computeBill(input: ComputeInput): ComputedBill {
  const withTax = input.taxMode !== "NONE";

  const nets = input.lines.map((l) => {
    const gross = roundDiv(l.rate * qtyMilli(l.qty), 1000n);
    const discount = roundDiv(gross * bp(l.discountPct), 10000n);
    return { gross, discount, net: gross - discount };
  });
  const subtotal = nets.reduce((s, n) => s + n.net, 0n);

  let billDiscount = input.discountAmt && input.discountAmt > 0n ? input.discountAmt : roundDiv(subtotal * bp(input.discountPct), 10000n);
  if (billDiscount > subtotal) billDiscount = subtotal;

  // spread the bill discount over the lines in proportion to their value; the last paying line takes the remainder
  const shares = nets.map((n) => (subtotal > 0n ? (billDiscount * n.net) / subtotal : 0n));
  const lastPaying = nets.map((n) => n.net > 0n).lastIndexOf(true);
  if (lastPaying >= 0) shares[lastPaying] = shares[lastPaying]! + (billDiscount - shares.reduce((s, x) => s + x, 0n));

  const lines: ComputedLine[] = input.lines.map((l, i) => {
    const taxable = nets[i]!.net - shares[i]!;
    const gstRate = withTax ? (l.gstRate ?? 0) : 0;
    const tax = roundDiv(taxable * bp(gstRate), 10000n);
    return { gross: nets[i]!.gross, discount: nets[i]!.discount + shares[i]!, taxable, gstRate, tax, amount: taxable + tax };
  });

  const extras = (input.extraCharges ?? []).map((c) => {
    const gstRate = withTax ? (c.gstRate ?? 0) : 0;
    const tax = roundDiv(c.amount * bp(gstRate), 10000n);
    return { label: c.label, taxable: c.amount, gstRate, tax, amount: c.amount + tax };
  });

  const taxableValue = lines.reduce((s, l) => s + l.taxable, 0n) + extras.reduce((s, e) => s + e.taxable, 0n);
  const totalTax = lines.reduce((s, l) => s + l.tax, 0n) + extras.reduce((s, e) => s + e.tax, 0n);
  const split = (tax: bigint) =>
    input.taxMode === "CGST_SGST" ? { cgst: tax / 2n, sgst: tax - tax / 2n, igst: 0n }
    : input.taxMode === "IGST" ? { cgst: 0n, sgst: 0n, igst: tax }
    : { cgst: 0n, sgst: 0n, igst: 0n };
  const { cgst, sgst, igst } = split(totalTax);

  const preRound = taxableValue + totalTax;
  const roundOff = input.autoRoundOff ? roundDiv(preRound, 100n) * 100n - preRound : 0n;

  const rows = new Map<string, HsnRow>();
  const add = (hsn: string, gstRate: number, taxable: bigint, tax: bigint) => {
    const key = `${hsn}|${gstRate}`;
    const row = rows.get(key) ?? { hsn, gstRate, taxable: 0n, tax: 0n, cgst: 0n, sgst: 0n, igst: 0n };
    row.taxable += taxable;
    row.tax += tax;
    rows.set(key, row);
  };
  lines.forEach((l, i) => add(input.lines[i]!.hsn ?? "", l.gstRate, l.taxable, l.tax));
  extras.forEach((e) => add("CHARGES", e.gstRate, e.taxable, e.tax));
  const hsnSummary = [...rows.values()].map((r) => ({ ...r, ...split(r.tax) }));

  return { taxMode: input.taxMode, lines, extras, subtotal, discountAmt: billDiscount, taxableValue, cgst, sgst, igst, roundOff, total: preRound + roundOff, hsnSummary };
}
