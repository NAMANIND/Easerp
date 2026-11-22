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
import { AttendanceEditDialog } from "./dialogs";

const TONE: Record<DayTone, string> = {
  present: "bg-green-100 text-green-800 hover:bg-green-200", half: "bg-amber-100 text-amber-800 hover:bg-amber-200", absent: "bg-red-100 text-red-700 hover:bg-red-200",
  pending: "bg-surface text-muted ring-1 ring-inset ring-border", none: "text-ink hover:bg-surface",
};
const WEEK = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** Month calendar of one worker's attendance across sites. Click a day to mark or fix it. */
export function DesktopWorkerCalendar({ workerId, name }: { workerId: string; name: string }) {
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
    <div className="grid gap-6 lg:grid-cols-[1fr_220px]">
      <div>
        <div className="mb-3 flex items-center gap-2">
          <button aria-label="Previous month" onClick={() => setMonth(shiftMonth(month, -1))} className="grid size-8 place-items-center rounded-md border border-border hover:bg-surface"><ChevronLeft size={16} /></button>
          <p className="min-w-36 text-center font-semibold">{monthLabel(month)}</p><DatePickButton type="month" value={month} max={today.slice(0, 7)} label="Pick a month" className="size-9 rounded-lg border border-border" onChange={setMonth} />
          <button aria-label="Next month" disabled={month >= today.slice(0, 7)} onClick={() => setMonth(shiftMonth(month, 1))} className="grid size-8 place-items-center rounded-md border border-border hover:bg-surface disabled:opacity-30"><ChevronRight size={16} /></button>
        </div>
        {isLoading ? <Skeleton className="h-72 w-full rounded-xl" /> : (
          <div className="grid grid-cols-7 gap-1.5">
            {WEEK.map((w) => <span key={w} className="pb-1 text-center text-xs font-semibold text-muted">{w}</span>)}
            {monthGrid(month).map((iso, i) => {
              if (!iso) return <span key={i} />;
              const marks = byDay.get(iso) ?? [];
              const tone = dayTone(marks.map((m) => m.status));
              const ot = marks.some((m) => m.overtimeHours > 0);
              return (
                <button key={iso} onClick={() => setDay(iso)} aria-label={`${iso} ${tone}`}
                  className={cn("relative h-14 rounded-lg text-sm font-semibold transition", TONE[tone], iso === today && "ring-2 ring-brand", iso > today && "opacity-40")}>
                  {Number(iso.slice(8))}
                  {ot && <span className="absolute right-1.5 top-1 text-[11px] font-bold leading-none">+</span>}
                  {marks.length > 1 && <span className="absolute bottom-1.5 left-1/2 size-1 -translate-x-1/2 rounded-full bg-current opacity-60" />}
                </button>
              );
            })}
          </div>
        )}
      </div>
      <aside className="space-y-4 text-sm">
        {data && (
          <div className="divide-y divide-border rounded-xl border border-border">
            <div className="p-3"><p className="text-xs text-muted">Days worked</p><p className="text-xl font-semibold">{data.totals.daysWorked}</p></div>
            <div className="p-3"><p className="text-xs text-muted">Earned</p><Amount paise={data.totals.earned} className="text-xl font-semibold" /></div>
          </div>
        )}
        <div className="space-y-1.5 text-xs text-muted">
          <p><i className="mr-1.5 inline-block size-2.5 rounded bg-green-300" />Present</p><p><i className="mr-1.5 inline-block size-2.5 rounded bg-amber-300" />Half day</p>
          <p><i className="mr-1.5 inline-block size-2.5 rounded bg-red-300" />Absent</p><p><b>+</b> Overtime</p><p>Click a day to mark or fix it.</p>
        </div>
      </aside>
      {day && data && <AttendanceEditDialog workerId={workerId} name={name} date={day} sites={data.sites} marks={byDay.get(day) ?? []} lastPayoutDate={data.lastPayoutDate} open onClose={() => setDay(null)} />}
    </div>
  );
}
