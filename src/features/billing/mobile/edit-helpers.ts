import { toPaise } from "@/shared/money";

/** "38000" paise → "380", "38050" → "380.5". For filling form inputs from stored paise. */
export function paiseToRupees(p: string | bigint): string {
  const n = BigInt(p);
  const whole = n / 100n;
  const frac = (n % 100n).toString().padStart(2, "0").replace(/0+$/, "");
  return frac ? `${whole}.${frac}` : `${whole}`;
}

export interface EditLine { description: string; hsn: string; qty: string; unit: string; rate: string; discountPct: string; gstRate: string }
export interface EditExtra { label: string; amount: string; gstRate: string }
export type DiscountMode = "none" | "pct" | "amt";

export const blankLine = (): EditLine => ({ description: "", hsn: "", qty: "1", unit: "nos", rate: "", discountPct: "", gstRate: "" });

/** A line the server can price: has a name, a positive quantity and rate. */
export const isValidLine = (l: EditLine) => l.description.trim() !== "" && Number(l.qty) > 0 && Number(l.rate) > 0;

/** The pricing part of the request, shared by the live preview and the save. */
export function pricingBody(s: { lines: EditLine[]; mode: DiscountMode; discount: string; extras: EditExtra[]; roundOff: boolean; placeOfSupply: string; gst: boolean }) {
  const items = s.lines.filter(isValidLine).map((l) => ({
    description: l.description.trim(), qty: l.qty, unit: l.unit.trim() || "nos", rate: toPaise(l.rate).toString(),
    ...(s.gst && l.hsn.trim() ? { hsn: l.hsn.trim() } : {}),
    discountPct: l.discountPct !== "" ? Number(l.discountPct) : null,
    ...(s.gst && l.gstRate !== "" ? { gstRate: Number(l.gstRate) } : {}),
  }));
  const extraCharges = s.extras.filter((x) => x.label.trim() && Number(x.amount) > 0).map((x) => ({ label: x.label.trim(), amount: toPaise(x.amount).toString(), ...(s.gst && x.gstRate !== "" ? { gstRate: Number(x.gstRate) } : {}) }));
  return {
    items, extraCharges, roundOff: s.roundOff,
    discountPct: s.mode === "pct" && Number(s.discount) > 0 ? Number(s.discount) : null,
    discountAmt: s.mode === "amt" && Number(s.discount) > 0 ? toPaise(s.discount).toString() : null,
    ...(s.gst && s.placeOfSupply ? { placeOfSupply: s.placeOfSupply } : {}),
  };
}
