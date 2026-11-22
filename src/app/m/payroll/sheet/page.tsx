"use client";
import { DatePickButton } from "@/ui/primitives/date-field";
import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { shiftMonth, monthLabel } from "@/features/payroll/calendar";
import { useSheet, useSites, useWorkerMonth } from "@/features/payroll/hooks";
import { AttendanceEditSheet } from "@/features/payroll/mobile/attendance-edit-sheet";
import type { AttendanceStatus } from "@/features/payroll/types";
import { isoDate } from "@/shared/dates";
import { cn } from "@/ui/cn";
import { AppBar } from "@/ui/mobile/app-bar";
import { EmptyState, ListSkeleton } from "@/ui/mobile/list";
import { Chip } from "@/ui/primitives/chip";

const LETTER: Record<AttendanceStatus, string> = { PRESENT: "P", HALF: "H", ABSENT: "A", PENDING: "·" };
const TONE: Record<AttendanceStatus, string> = { PRESENT: "bg-green-100 text-green-800", HALF: "bg-amber-100 text-amber-800", ABSENT: "bg-red-100 text-red-700", PENDING: "bg-surface text-muted" };

/** Monthly attendance sheet for one site: a row per worker, a column per day. Tap a cell to fix that day. */
export default function AttendanceSheet() {
  const today = isoDate();
  const { data: sites } = useSites();
  const [siteId, setSiteId] = useState<string | null>(null);
  const [month, setMonth] = useState(today.slice(0, 7));
  const [cell, setCell] = useState<{ workerId: string; name: string; date: string } | null>(null);
  const site = siteId ?? sites?.[0]?.id ?? null;
  const { data, isLoading } = useSheet(site, month);

  return (
    <>
      <AppBar back title="Attendance sheet" />
      <main className="space-y-4 pb-8">
        <div className="no-scrollbar flex gap-2 overflow-x-auto px-4">{sites?.map((s) => <Chip key={s.id} active={site === s.id} onClick={() => setSiteId(s.id)}>{s.name}</Chip>)}</div>
        <div className="flex items-center justify-between px-4">
          <button aria-label="Previous month" onClick={() => setMonth(shiftMonth(month, -1))} className="grid size-10 place-items-center rounded-full active:bg-surface"><ChevronLeft /></button>
          <div className="flex items-center gap-1"><p className="font-semibold">{monthLabel(month)}</p><DatePickButton type="month" value={month} max={today.slice(0, 7)} label="Pick a month" className="size-9" onChange={setMonth} /></div>
          <button aria-label="Next month" disabled={month >= today.slice(0, 7)} onClick={() => setMonth(shiftMonth(month, 1))} className="grid size-10 place-items-center rounded-full active:bg-surface disabled:opacity-30"><ChevronRight /></button>
        </div>
        {sites && sites.length === 0 ? <EmptyState title="No sites yet" hint="Add a site in Settings first." /> : isLoading || !data ? <ListSkeleton rows={4} /> : data.workers.length === 0 ? (
          <EmptyState title="No workers at this site" hint="Assign workers to this site to see them here." />
        ) : (
          <div className="overflow-x-auto">
            <table className="border-separate border-spacing-0 text-xs">
              <thead>
                <tr>
                  <th className="sticky left-0 z-10 min-w-28 bg-bg px-3 py-2 text-left font-semibold text-muted">Worker</th>
                  {Array.from({ length: data.daysInMonth }, (_, i) => <th key={i} className="min-w-8 px-0.5 py-2 font-semibold text-muted">{i + 1}</th>)}
                  <th className="min-w-12 px-2 py-2 font-semibold text-muted">Days</th>
                </tr>
              </thead>
              <tbody>
                {data.workers.map((w) => (
                  <tr key={w.workerId}>
                    <td className="sticky left-0 z-10 max-w-28 truncate bg-bg px-3 py-1.5 text-sm font-medium">{w.name}</td>
                    {Array.from({ length: data.daysInMonth }, (_, i) => {
                      const iso = `${month}-${String(i + 1).padStart(2, "0")}`;
                      const d = w.days[iso];
                      return (
                        <td key={iso} className="p-0.5">
                          <button aria-label={`${w.name} ${iso}`} onClick={() => setCell({ workerId: w.workerId, name: w.name, date: iso })}
                            className={cn("grid size-7 place-items-center rounded-md font-bold", d ? TONE[d.status] : "text-border", iso > today && "opacity-40")}>{d ? LETTER[d.status] : "–"}</button>
                        </td>
                      );
                    })}
                    <td className="px-2 text-center text-sm font-semibold tabular-nums">{w.daysWorked}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="px-5 text-xs text-muted">P present · H half day · A absent. Tap any cell to mark or fix that day.</p>
      </main>
      {cell && site && <CellEditor key={`${cell.workerId}-${cell.date}`} siteId={site} siteName={sites?.find((s) => s.id === site)?.name ?? ""} cell={cell} month={month} onClose={() => setCell(null)} />}
    </>
  );
}

/** Loads the worker's full month so overtime and notes already saved are kept when a day is edited. */
function CellEditor({ siteId, siteName, cell, month, onClose }: { siteId: string; siteName: string; cell: { workerId: string; name: string; date: string }; month: string; onClose: () => void }) {
  const { data } = useWorkerMonth(cell.workerId, month);
  if (!data) return null;
  const marks = data.days.filter((d) => d.date === cell.date);
  const sites = data.sites.some((s) => s.siteId === siteId) ? data.sites : [{ siteId, siteName, cycle: "DAILY" as const }, ...data.sites];
  return <AttendanceEditSheet workerId={cell.workerId} name={cell.name} date={cell.date} sites={sites.filter((s) => s.siteId === siteId)} marks={marks.filter((m) => m.siteId === siteId)} lastPayoutDate={data.lastPayoutDate} open onClose={onClose} />;
}
