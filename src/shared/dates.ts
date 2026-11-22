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
