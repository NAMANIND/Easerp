/** Business dates are plain calendar dates (YYYY-MM-DD) in the user's local day. */
export const isoDate = (d: Date = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export const addDays = (iso: string, n: number) => {
  const d = new Date(iso + "T00:00:00");
  d.setDate(d.getDate() + n);
  return isoDate(d);
};

/** "22 Nov" or "22 Nov 2026" when not this year. Accepts ISO date or timestamp. */
export function shortDate(value: string): string {
  const d = new Date(value.length === 10 ? value + "T00:00:00" : value);
  const sameYear = d.getFullYear() === new Date().getFullYear();
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", ...(sameYear ? {} : { year: "numeric" }) });
}

export function dayLabel(iso: string): string {
  const today = isoDate();
  if (iso === today) return "Today";
  if (iso === addDays(today, -1)) return "Yesterday";
  return shortDate(iso);
}

/** "4:18 pm" from a timestamp, in the user's local time. */
export function shortTime(timestamp: string): string {
  return new Date(timestamp).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true }).replace(/\s?([ap])m/i, (_, x: string) => ` ${x.toLowerCase()}m`);
}

const localDay = (d: Date) => isoDate(d);

/**
 * The date an entry is for plus the exact time it was saved: "23 Nov, 4:18 pm".
 * If the entry was dated on a different day from when it was saved (backdated), both are kept:
 * "20 Nov · entered 24 Nov, 4:18 pm". Without a timestamp it falls back to the date alone.
 */
export function timeNote(date: string, createdAt?: string | null): string {
  if (!createdAt) return "";
  const saved = new Date(createdAt);
  if (Number.isNaN(+saved)) return "";
  return date.slice(0, 10) === localDay(saved) ? shortTime(createdAt) : `entered ${shortDate(createdAt)}, ${shortTime(createdAt)}`;
}

export function dateTime(date: string, createdAt?: string | null): string {
  if (!createdAt) return shortDate(date);
  const saved = new Date(createdAt);
  if (Number.isNaN(+saved)) return shortDate(date);
  const day = date.slice(0, 10);
  if (day === localDay(saved)) return `${shortDate(day)}, ${shortTime(createdAt)}`;
  return `${shortDate(day)} · entered ${shortDate(createdAt)}, ${shortTime(createdAt)}`;
}
