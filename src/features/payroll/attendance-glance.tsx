"use client";
import Link from "next/link";
import { useState } from "react";
import { isoDate } from "@/shared/dates";
import { useMe } from "@/shared/use-me";
import { Chip } from "@/ui/primitives/chip";
import { useAttendanceDay, useSites } from "./hooks";
import { STATUS_TONE, STATUS_WORD } from "./sheet-range";

/** Today's attendance for one site, right on the dashboard: who is in, who is not marked, with a site filter. */
export function AttendanceGlance({ markHref, sheetHref }: { markHref: string; sheetHref: string }) {
  const { hasModule, can } = useMe();
  const allowed = hasModule("PAYROLL") && can("payroll:view");
  const today = isoDate();
  const { data: sites } = useSites();
  const [picked, setPicked] = useState<string | null>(null);
  const siteId = allowed ? (picked ?? sites?.[0]?.id ?? null) : null;
  const { data, isLoading } = useAttendanceDay(siteId, today);
  if (!allowed) return null;
  if (sites && sites.length === 0) return null;
  const s = data?.summary;
  const rows = (data?.workers ?? []).filter((w) => w.assigned);
  const shown = rows.slice(0, 8);
  const pills: [string, number | undefined, string][] = [["Present", s?.present, "bg-green-100 text-green-800"], ["Half day", s?.half, "bg-amber-100 text-amber-800"], ["Absent", s?.absent, "bg-red-100 text-red-700"], ["Not marked", s ? s.unmarked + s.pending : undefined, "bg-surface text-muted"]];
  return (
    <section className="rounded-2xl border border-border bg-bg p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">Attendance today</h2>
        <div className="flex gap-3 text-sm font-semibold text-brand"><Link href={markHref}>Mark attendance</Link><Link href={sheetHref}>See sheet</Link></div>
      </div>
      {sites && sites.length > 1 && <div className="no-scrollbar -mx-1 mt-3 flex gap-2 overflow-x-auto px-1">{sites.map((x) => <Chip key={x.id} active={siteId === x.id} onClick={() => setPicked(x.id)}>{x.name}</Chip>)}</div>}
      <div className="mt-3 flex flex-wrap gap-2">
        {pills.map(([label, n, tone]) => <span key={label} className={`rounded-full px-3 py-1 text-xs font-semibold ${tone}`}>{label} {n ?? "–"}</span>)}
      </div>
      {isLoading ? <p className="mt-3 text-sm text-muted">Loading…</p> : rows.length === 0 ? <p className="mt-3 text-sm text-muted">No workers at this site yet.</p> : (
        <ul className="mt-3 divide-y divide-border">
          {shown.map((w) => {
            const st = w.status && w.status !== "PENDING" ? w.status : null;
            return (
              <li key={w.workerId} className="flex items-center justify-between py-2 text-sm">
                <span className="truncate font-medium">{w.name}</span>
                <span className={`ml-3 shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${st ? STATUS_TONE[st] : "bg-surface text-muted"}`}>{st ? STATUS_WORD[st] : "Not marked"}</span>
              </li>
            );
          })}
          {rows.length > shown.length && <li className="py-2 text-xs text-muted">and {rows.length - shown.length} more. Open the sheet to see everyone.</li>}
        </ul>
      )}
    </section>
  );
}
