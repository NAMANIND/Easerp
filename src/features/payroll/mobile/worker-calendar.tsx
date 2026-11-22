"use client";
import { DatePickButton } from "@/ui/primitives/date-field";
import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { isoDate } from "@/shared/dates";
import { cn } from "@/ui/cn";
import { Amount } from "@/ui/mobile/money";
import { Skeleton } from "@/ui/mobile/list";
import { dayTone, monthGrid, monthLabel, shiftMonth, type DayTone } from "../calendar";
import { useWorkerMonth } from "../hooks";
import { AttendanceEditSheet } from "./attendance-edit-sheet";

const TONE: Record<DayTone, string> = {
  present: "bg-green-100 text-green-800",
  half: "bg-amber-100 text-amber-800",
  absent: "bg-red-100 text-red-700",
  pending: "bg-surface text-muted ring-1 ring-inset ring-border",
  none: "text-ink",
};
const WEEK = ["M", "T", "W", "T", "F", "S", "S"];

/** A month calendar of one worker's attendance across sites. Tap a day to mark or fix it. */
export function WorkerCalendar({ workerId, name }: { workerId: string; name: string }) {
  const today = isoDate();
  const [month, setMonth] = useState(today.slice(0, 7));
  const [day, setDay] = useState<string | null>(null);
  const { data, isLoading } = useWorkerMonth(workerId, month);
  const byDay = useMemo(() => {
    const m = new Map<string, NonNullable<typeof data>["days"]>();
    for (const d of data?.days ?? []) m.set(d.date, [...(m.get(d.date) ?? []), d]);
    return m;
  }, [data]);

  return (
    <div className="mx-4 space-y-3">
      <div className="flex items-center justify-between">
        <button aria-label="Previous month" onClick={() => setMonth(shiftMonth(month, -1))} className="grid size-10 place-items-center rounded-full active:bg-surface"><ChevronLeft /></button>
        <div className="flex items-center gap-1"><p className="font-semibold">{monthLabel(month)}</p><DatePickButton type="month" value={month} max={today.slice(0, 7)} label="Pick a month" className="size-9" onChange={setMonth} /></div>
        <button aria-label="Next month" disabled={month >= today.slice(0, 7)} onClick={() => setMonth(shiftMonth(month, 1))} className="grid size-10 place-items-center rounded-full active:bg-surface disabled:opacity-30"><ChevronRight /></button>
      </div>

      {isLoading ? <Skeleton className="h-64 w-full rounded-card" /> : (
        <div className="grid grid-cols-7 gap-1.5 text-center">
          {WEEK.map((w, i) => <span key={i} className="pb-1 text-xs font-semibold text-muted">{w}</span>)}
          {monthGrid(month).map((iso, i) => {
            if (!iso) return <span key={i} />;
            const marks = byDay.get(iso) ?? [];
            const tone = dayTone(marks.map((m) => m.status));
            const ot = marks.some((m) => m.overtimeHours > 0);
            return (
              <button key={iso} onClick={() => setDay(iso)} aria-label={`${iso} ${tone}`}
                className={cn("relative grid aspect-square place-items-center rounded-xl text-sm font-semibold transition active:scale-90", TONE[tone], iso === today && "ring-2 ring-brand", iso > today && "opacity-40")}>
                {Number(iso.slice(8))}
                {ot && <span className="absolute right-1 top-0.5 text-[10px] font-bold leading-none">+</span>}
                {marks.length > 1 && <span className="absolute bottom-1 size-1 rounded-full bg-current opacity-60" />}
              </button>
            );
          })}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-muted">
        <span><i className="mr-1 inline-block size-2.5 rounded bg-green-300" />Present</span>
        <span><i className="mr-1 inline-block size-2.5 rounded bg-amber-300" />Half</span>
        <span><i className="mr-1 inline-block size-2.5 rounded bg-red-300" />Absent</span>
        <span><b>+</b> Overtime</span>
      </div>

      {data && (
        <div className="grid grid-cols-2 divide-x divide-border rounded-card border border-border">
          <div className="p-3 text-center"><p className="text-xs text-muted">Days worked</p><p className="text-xl font-bold">{data.totals.daysWorked}</p></div>
          <div className="p-3 text-center"><p className="text-xs text-muted">Earned</p><Amount paise={data.totals.earned} className="text-xl font-bold" /></div>
        </div>
      )}

      {day && data && (
        <AttendanceEditSheet workerId={workerId} name={name} date={day} sites={data.sites} marks={byDay.get(day) ?? []} lastPayoutDate={data.lastPayoutDate} open onClose={() => setDay(null)} />
      )}
    </div>
  );
}
