/** Date-range maths for the dashboard charts. Pure, so it can be unit tested without a database. */
export type RangeKey = "7d" | "30d" | "90d" | "12m";
export type Granularity = "day" | "month";

export interface Range { key: RangeKey; granularity: Granularity; start: string; end: string; prevStart: string; prevEnd: string; keys: string[] }

const iso = (d: Date) => d.toISOString().slice(0, 10);
const utc = (s: string) => new Date(`${s}T00:00:00.000Z`);
const addDays = (d: Date, n: number) => new Date(d.getTime() + n * 86_400_000);
const monthStart = (d: Date, delta = 0) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + delta, 1));

/** The window ending on `to` (a YYYY-MM-DD business date) and the equally long window just before it, for "vs last period". */
export function resolveRange(key: RangeKey, to: string): Range {
  const end = utc(to);
  if (key === "12m") {
    const start = monthStart(end, -11);
    const prevStart = monthStart(end, -23);
    const prevEnd = addDays(start, -1);
    const keys = Array.from({ length: 12 }, (_, i) => iso(monthStart(end, -11 + i)).slice(0, 7));
    return { key, granularity: "month", start: iso(start), end: iso(end), prevStart: iso(prevStart), prevEnd: iso(prevEnd), keys };
  }
  const days = key === "7d" ? 7 : key === "30d" ? 30 : 90;
  const start = addDays(end, -(days - 1));
  const prevEnd = addDays(start, -1);
  const prevStart = addDays(prevEnd, -(days - 1));
  const keys = Array.from({ length: days }, (_, i) => iso(addDays(start, i)));
  return { key, granularity: "day", start: iso(start), end: iso(end), prevStart: iso(prevStart), prevEnd: iso(prevEnd), keys };
}

/** The bucket a business date falls in: itself for days, YYYY-MM for months. */
export const bucketOf = (date: Date | string, g: Granularity) => (typeof date === "string" ? date : iso(date)).slice(0, g === "day" ? 10 : 7);

/** Add `value` into the right bucket. Rows outside the window are ignored. */
export function addTo(acc: Map<string, bigint>, date: Date | string, value: bigint | null | undefined, g: Granularity) {
  const k = bucketOf(date, g);
  if (acc.has(k)) acc.set(k, acc.get(k)! + (value ?? 0n));
}

export const zeroed = (keys: string[]) => new Map(keys.map((k) => [k, 0n] as const));
export const sum = (m: Map<string, bigint>) => [...m.values()].reduce((a, b) => a + b, 0n);
