/** Money is integer paise everywhere. Convert only at the edges (input and display). */

/** "1234.50" → 123450n. Accepts at most 2 decimals. */
export function toPaise(input: string | number): bigint {
  const s = String(input).trim().replace(/,/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(s)) throw new Error(`Invalid amount: ${input}`);
  const [rupees, paise = ""] = s.split(".");
  return BigInt(rupees!) * 100n + BigInt(paise.padEnd(2, "0"));
}

/** 12345678n → "₹1,23,456.78" (Indian digit grouping). */
export function formatINR(paise: bigint | string | number, opts: { decimals?: boolean } = {}): string {
  const p = BigInt(paise);
  const neg = p < 0n;
  const abs = neg ? -p : p;
  const rupees = (abs / 100n).toString();
  const frac = (abs % 100n).toString().padStart(2, "0");
  const last3 = rupees.slice(-3);
  const rest = rupees.slice(0, -3);
  const grouped = rest ? rest.replace(/\B(?=(\d{2})+(?!\d))/g, ",") + "," + last3 : last3;
  const showFrac = opts.decimals ?? frac !== "00";
  return `${neg ? "-" : ""}₹${grouped}${showFrac ? "." + frac : ""}`;
}
