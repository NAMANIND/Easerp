import { addDays } from "@/shared/dates";
import type { AttendanceStatus } from "./types";

/** Pure date helpers for the payroll screens (month calendars and summary periods). Unit tested. */

export function shiftMonth(month: string, n: number): string {
  const [y, m] = month.split("-").map(Number) as [number, number];
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

export const monthLabel = (month: string) =>
  new Date(`${month}-01T00:00:00Z`).toLocaleDateString("en-IN", { month: "long", year: "numeric", timeZone: "UTC" });

export const daysInMonth = (month: string) => {
  const [y, m] = month.split("-").map(Number) as [number, number];
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
};

/** Calendar cells for a month, Monday first. `null` pads the start of the first week. */
export function monthGrid(month: string): (string | null)[] {
  const first = new Date(`${month}-01T00:00:00Z`);
  const lead = (first.getUTCDay() + 6) % 7; // Mon=0 … Sun=6
  const cells: (string | null)[] = Array(lead).fill(null);
  for (let d = 1; d <= daysInMonth(month); d++) cells.push(`${month}-${String(d).padStart(2, "0")}`);
  return cells;
}

export type DayTone = "none" | "pending" | "absent" | "half" | "present";
const UNITS: Record<AttendanceStatus, number> = { PRESENT: 1, HALF: 0.5, ABSENT: 0, PENDING: 0 };

/** One colour for a day that may have marks at several sites. */
export function dayTone(statuses: AttendanceStatus[]): DayTone {
  if (statuses.length === 0) return "none";
  if (statuses.every((s) => s === "PENDING")) return "pending";
  const units = statuses.reduce((sum, s) => sum + UNITS[s], 0);
  if (units >= 1) return "present";
  if (units > 0) return "half";
  return "absent";
}

export type PeriodKind = "this_week" | "last_week" | "this_month" | "last_month";

/**
 * Summary periods. A "week" ends on the org's pay-week day (weekEndDay, 0=Sun): it starts the day after the most
 * recent week-end that is before today. `to` never goes past today.
 */
export function periodRange(kind: PeriodKind, today: string, weekEndDay: number): { from: string; to: string } {
  if (kind === "this_month" || kind === "last_month") {
    const month = today.slice(0, 7);
    const m = kind === "this_month" ? month : shiftMonth(month, -1);
    const to = `${m}-${String(daysInMonth(m)).padStart(2, "0")}`;
    return { from: `${m}-01`, to: to > today ? today : to };
  }
  const dow = new Date(`${today}T00:00:00Z`).getUTCDay();
  const since = (dow - weekEndDay + 7) % 7 || 7; // days since the last week-end (7 when today is the week-end)
  const thisStart = addDays(today, -(since - 1));
  if (kind === "this_week") {
    const end = addDays(thisStart, 6);
    return { from: thisStart, to: end > today ? today : end };
  }
  return { from: addDays(thisStart, -7), to: addDays(thisStart, -1) };
}
