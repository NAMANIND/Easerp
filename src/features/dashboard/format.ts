/** Number helpers for charts. The API sends paise as strings; charts want plain rupee numbers. */
export const rupees = (paise: string | bigint | number) => Number(paise) / 100;

/** ₹1.2L, ₹3.4Cr, ₹850. Indian shorthand for axis labels. */
export function compactINR(n: number): string {
  const a = Math.abs(n);
  const sign = n < 0 ? "-" : "";
  const f = (v: number, unit: string) => `${sign}₹${v >= 100 ? Math.round(v) : Math.round(v * 10) / 10}${unit}`;
  if (a >= 1e7) return f(a / 1e7, "Cr");
  if (a >= 1e5) return f(a / 1e5, "L");
  if (a >= 1e3) return f(a / 1e3, "K");
  return `${sign}₹${Math.round(a)}`;
}

export const fullINR = (n: number) => `₹${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

/** "22 Nov" for a day, "Nov 26" for a month bucket. */
export function bucketLabel(key: string): string {
  if (key.length === 7) return new Date(`${key}-01T00:00:00`).toLocaleDateString("en-IN", { month: "short", year: "2-digit" });
  return new Date(`${key}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

/** Percent change from `before` to `now`. Null when there is nothing to compare with. */
export function percentChange(now: number, before: number): number | null {
  if (!before) return null;
  return ((now - before) / Math.abs(before)) * 100;
}
