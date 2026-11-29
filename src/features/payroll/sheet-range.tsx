"use client";
import { useState } from "react";
import { isoDate } from "@/shared/dates";
import { Chip } from "@/ui/primitives/chip";
import { Input } from "@/ui/primitives/input";
import type { AttendanceStatus } from "./types";

export type SheetRangeKey = "yesterday" | "7d" | "14d" | "month" | "lastMonth" | "custom";
const OPTIONS: [SheetRangeKey, string][] = [["7d", "Last 7 days"], ["14d", "Last 14 days"], ["month", "This month"], ["lastMonth", "Last month"], ["yesterday", "Yesterday"], ["custom", "Custom"]];

const addDays = (iso: string, n: number) => new Date(+new Date(`${iso}T00:00:00.000Z`) + n * 86_400_000).toISOString().slice(0, 10);

/** The from / to dates (inclusive) for a quick range. "Last 7 days" ends today. */
export function rangeDates(key: SheetRangeKey, today: string, custom: { from: string; to: string }) {
  switch (key) {
    case "yesterday": return { from: addDays(today, -1), to: addDays(today, -1) };
    case "7d": return { from: addDays(today, -6), to: today };
    case "14d": return { from: addDays(today, -13), to: today };
    case "month": return { from: `${today.slice(0, 7)}-01`, to: lastOfMonth(today.slice(0, 7)) };
    case "lastMonth": { const first = `${today.slice(0, 7)}-01`; const prev = addDays(first, -1).slice(0, 7); return { from: `${prev}-01`, to: lastOfMonth(prev) }; }
    case "custom": return custom;
  }
}
const lastOfMonth = (ym: string) => { const [y, m] = ym.split("-").map(Number) as [number, number]; return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10); };

/** State for the sheet's date range. Default is the last 7 days, the thing people check most. */
export function useSheetRange() {
  const today = isoDate();
  const [key, setKey] = useState<SheetRangeKey>("7d");
  const [custom, setCustom] = useState({ from: addDays(today, -6), to: today });
  const { from, to } = rangeDates(key, today, custom);
  const tooLong = key === "custom" && (+new Date(to) - +new Date(from)) / 86_400_000 + 1 > 62;
  return { key, setKey, custom, setCustom, from, to, today, tooLong, invalid: from > to || tooLong };
}

export function SheetRangePicker({ range }: { range: ReturnType<typeof useSheetRange> }) {
  return (
    <div className="space-y-2">
      <div className="no-scrollbar flex gap-2 overflow-x-auto">{OPTIONS.map(([k, l]) => <Chip key={k} active={range.key === k} onClick={() => range.setKey(k)}>{l}</Chip>)}</div>
      {range.key === "custom" && (
        <div className="grid grid-cols-2 gap-2">
          <label className="text-xs text-muted">From<Input type="date" value={range.custom.from} max={range.today} onChange={(e) => range.setCustom((c) => ({ ...c, from: e.target.value }))} /></label>
          <label className="text-xs text-muted">To<Input type="date" value={range.custom.to} max={range.today} onChange={(e) => range.setCustom((c) => ({ ...c, to: e.target.value }))} /></label>
        </div>
      )}
      {range.invalid && <p className="text-xs text-danger">{range.tooLong ? "Pick up to 62 days at a time." : "The end date is before the start date."}</p>}
    </div>
  );
}

export const STATUS_LETTER: Record<AttendanceStatus, string> = { PRESENT: "P", HALF: "H", ABSENT: "A", PENDING: "·" };
export const STATUS_TONE: Record<AttendanceStatus, string> = { PRESENT: "bg-green-100 text-green-800", HALF: "bg-amber-100 text-amber-800", ABSENT: "bg-red-100 text-red-700", PENDING: "bg-surface text-muted" };
export const STATUS_WORD: Record<AttendanceStatus, string> = { PRESENT: "Present", HALF: "Half day", ABSENT: "Absent", PENDING: "Not decided" };

/** Plain-words key for the letters, so nobody has to guess what P, H and A mean. */
export function SheetLegend() {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted">
      {(["PRESENT", "HALF", "ABSENT"] as const).map((s) => (
        <span key={s} className="flex items-center gap-1.5"><span className={`grid size-5 place-items-center rounded font-bold ${STATUS_TONE[s]}`}>{STATUS_LETTER[s]}</span>{STATUS_WORD[s]}</span>
      ))}
      <span className="flex items-center gap-1.5"><span className="grid size-5 place-items-center rounded font-bold text-border">–</span>Not marked yet</span>
    </div>
  );
}

const WEEKDAY = ["S", "M", "T", "W", "T", "F", "S"];
/** "12" with the weekday letter below it, and the month name on the first day shown and on every 1st. */
export function DayHeader({ iso, first }: { iso: string; first: boolean }) {
  const d = new Date(`${iso}T00:00:00.000Z`);
  const day = d.getUTCDate();
  return (
    <span className="flex flex-col items-center leading-tight">
      {(first || day === 1) && <span className="text-[9px] font-semibold uppercase text-brand">{d.toLocaleString("en-IN", { month: "short", timeZone: "UTC" })}</span>}
      <span>{day}</span>
      <span className="text-[9px] font-normal text-muted">{WEEKDAY[d.getUTCDay()]}</span>
    </span>
  );
}
