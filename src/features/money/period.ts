import { isoDate } from "@/shared/dates";

/** First and last day (YYYY-MM-DD) of the month `back` months before the current one. The current month ends today. */
export function monthBounds(back: number, now: Date = new Date()) {
  const first = new Date(now.getFullYear(), now.getMonth() - back, 1);
  const last = back === 0 ? now : new Date(now.getFullYear(), now.getMonth() - back + 1, 0);
  return { from: isoDate(first), to: isoDate(last) };
}

/** First and last day of a "YYYY-MM" month. */
export function monthRangeOf(ym: string) {
  const [y, m] = ym.split("-").map(Number) as [number, number];
  return { from: isoDate(new Date(y, m - 1, 1)), to: isoDate(new Date(y, m, 0)) };
}

/** "Nov 2026" for a "YYYY-MM" value. */
export const monthLabel = (ym: string) => new Date(`${ym}-01T00:00:00`).toLocaleDateString("en-IN", { month: "short", year: "numeric" });
