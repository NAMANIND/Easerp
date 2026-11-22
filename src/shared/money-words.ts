/** Amount in words, Indian system: 123456n paise (₹1,234.56) → "Rupees One Thousand Two Hundred Thirty Four and Fifty Six Paise Only". */

const ONES = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
const TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

function below100(n: number): string {
  return n < 20 ? ONES[n]! : `${TENS[Math.floor(n / 10)]}${n % 10 ? " " + ONES[n % 10] : ""}`;
}
function below1000(n: number): string {
  const h = Math.floor(n / 100);
  const r = n % 100;
  return [h ? `${ONES[h]} Hundred` : "", r ? below100(r) : ""].filter(Boolean).join(" ");
}

/** Whole number to words using crore / lakh / thousand. */
export function numberToWords(n: bigint): string {
  if (n === 0n) return "Zero";
  const parts: string[] = [];
  const crore = n / 10_000_000n;
  const lakh = Number((n % 10_000_000n) / 100_000n);
  const thousand = Number((n % 100_000n) / 1_000n);
  const rest = Number(n % 1_000n);
  if (crore > 0n) parts.push(`${numberToWords(crore)} Crore`);
  if (lakh) parts.push(`${below100(lakh)} Lakh`);
  if (thousand) parts.push(`${below100(thousand)} Thousand`);
  if (rest) parts.push(below1000(rest));
  return parts.join(" ");
}

export function amountInWords(paise: bigint | string | number): string {
  const p = BigInt(paise);
  const abs = p < 0n ? -p : p;
  const rupees = abs / 100n;
  const ps = Number(abs % 100n);
  const r = rupees > 0n || ps === 0 ? `Rupees ${numberToWords(rupees)}` : "";
  const q = ps ? `${r ? " and " : ""}${below100(ps)} Paise` : "";
  return `${p < 0n ? "Minus " : ""}${r}${q} Only`;
}
