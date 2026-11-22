"use client";
import Link from "next/link";
import { useState } from "react";
import { Check, ChevronLeft, ChevronRight, X } from "lucide-react";
import { useAttendanceDay, usePayrollMutation, useSites } from "@/features/payroll/hooks";
import type { AttendanceDay, AttendanceStatus } from "@/features/payroll/types";
import { addDays, dayLabel, isoDate } from "@/shared/dates";
import { api, ApiError } from "@/shared/api-client";
import { AppBar } from "@/ui/mobile/app-bar";
import { Avatar, EmptyState, ListSkeleton, Row, Section } from "@/ui/mobile/list";
import { Amount } from "@/ui/mobile/money";
import { toast } from "@/ui/mobile/toast";
import { cn } from "@/ui/cn";
import { Button } from "@/ui/primitives/button";

type Mark = Exclude<AttendanceStatus, "PENDING"> | null;
const OPTIONS: { v: Exclude<Mark, null>; label: string }[] = [{ v: "PRESENT", label: "Present" }, { v: "HALF", label: "Half" }, { v: "ABSENT", label: "Absent" }];

/** Mark attendance, site-wise. Step 1 choose site + date → step 2 mark workers → step 3 done. */
export default function MarkAttendance() {
  const { data: sites } = useSites();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [siteId, setSiteId] = useState<string | null>(null);
  const [date, setDate] = useState(isoDate());
  // Edits made on this screen, layered over what the server already has for this site/day.
  const [edits, setEdits] = useState<Record<string, Mark>>({});
  const [otEdits, setOtEdits] = useState<Record<string, number>>({});
  const { data: day, isFetching } = useAttendanceDay(siteId, date);
  const [result, setResult] = useState<AttendanceDay | null>(null);

  const marks: Record<string, Mark> = Object.fromEntries(
    (day?.workers ?? []).map((w) => [w.workerId, w.workerId in edits ? edits[w.workerId]! : w.status === "PENDING" ? null : w.status]),
  );
  const overtime: Record<string, number> = Object.fromEntries(
    (day?.workers ?? []).map((w) => [w.workerId, w.workerId in otEdits ? otEdits[w.workerId]! : w.overtimeHours]),
  );
  const setMarks = (f: (m: Record<string, Mark>) => Record<string, Mark>) => setEdits(f(marks));
  const setOvertime = (f: (o: Record<string, number>) => Record<string, number>) => setOtEdits(f(overtime));

  const save = usePayrollMutation((finishLater: boolean) =>
    api.put<unknown>("/api/v1/attendance", {
      siteId, date,
      entries: (day?.workers ?? [])
        .filter((w) => marks[w.workerId] || finishLater)
        .map((w) => ({ workerId: w.workerId, status: marks[w.workerId] ?? "PENDING", overtimeHours: overtime[w.workerId] || undefined })),
    }),
  );

  const workers = day?.workers ?? [];
  const unmarked = workers.filter((w) => !marks[w.workerId]).length;
  const count = (s: Mark) => workers.filter((w) => marks[w.workerId] === s).length;

  async function submit(finishLater: boolean) {
    try {
      await save.mutateAsync(finishLater);
      const fresh = await api.get<AttendanceDay>(`/api/v1/attendance?siteId=${siteId}&date=${date}`);
      setResult(fresh);
      setStep(3);
    } catch (e) {
      toast(e instanceof ApiError ? e.message : "Could not save", { tone: "error" });
    }
  }

  if (step === 3 && result) {
    return (
      <>
        <AppBar title="Attendance saved" />
        <main className="flex flex-col items-center gap-6 px-6 pt-10 text-center">
          <span className="grid size-20 place-items-center rounded-full bg-brand-soft text-brand"><Check size={40} strokeWidth={3} /></span>
          <div>
            <h2 className="text-2xl font-bold">All set for {dayLabel(date).toLowerCase()}</h2>
            <p className="mt-1 text-muted">{sites?.find((s) => s.id === siteId)?.name}</p>
          </div>
          <div className="grid w-full grid-cols-3 divide-x divide-border rounded-card border border-border">
            {[["Present", result.summary.present], ["Half", result.summary.half], ["Absent", result.summary.absent]].map(([l, n]) => (
              <div key={l} className="p-3"><p className="text-2xl font-bold">{n}</p><p className="text-xs text-muted">{l}</p></div>
            ))}
          </div>
          <p className="text-sm text-muted">Day&apos;s wages <Amount paise={result.summary.wages} className="font-semibold text-ink" />{result.summary.unmarked > 0 && ` · ${result.summary.unmarked} still pending`}</p>
          <div className="w-full space-y-3">
            <Button full size="lg" onClick={() => { setStep(1); setSiteId(null); setResult(null); }}>Mark another site</Button>
            <Link href="/payroll" className="block py-3 font-semibold text-brand">Done</Link>
          </div>
        </main>
      </>
    );
  }

  if (step === 2 && siteId) {
    return (
      <>
        <AppBar back title={sites?.find((s) => s.id === siteId)?.name ?? "Mark workers"} />
        <main className="space-y-4 pb-44">
          <div className="flex items-center justify-between px-5">
            <p className="font-semibold">{dayLabel(date)}</p>
            <button className="text-sm font-semibold text-brand" onClick={() => setEdits(Object.fromEntries(workers.map((w) => [w.workerId, "PRESENT" as const])))}>Mark all present</button>
          </div>
          {isFetching && !day ? <ListSkeleton /> : workers.length === 0 ? (
            <EmptyState title="No workers at this site" hint="Add workers and assign them to this site first." action={<Link href="/payroll/workers/new" className="font-semibold text-brand">Add a worker</Link>} />
          ) : (
            <Section>
              {workers.map((w) => (
                <div key={w.workerId} className="space-y-3 px-4 py-3">
                  <div className="flex items-center gap-3">
                    <Avatar name={w.name} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{w.name}</p>
                      <p className="text-xs text-muted">{w.cycle.toLowerCase()}{w.doubleSiteWarning ? " · marked at another site too" : ""}</p>
                    </div>
                    {w.yesterday && !marks[w.workerId] && (
                      <button className="rounded-full bg-surface px-3 py-1 text-xs font-medium text-muted" onClick={() => setMarks((m) => ({ ...m, [w.workerId]: w.yesterday === "PENDING" ? null : w.yesterday }))}>Same as yesterday</button>
                    )}
                  </div>
                  <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label={`Attendance for ${w.name}`}>
                    {OPTIONS.map((o) => {
                      const on = marks[w.workerId] === o.v;
                      return (
                        <button key={o.v} role="radio" aria-checked={on} onClick={() => setMarks((m) => ({ ...m, [w.workerId]: o.v }))}
                          className={cn("h-11 rounded-xl border text-sm font-semibold transition active:scale-95",
                            on ? (o.v === "ABSENT" ? "border-danger bg-red-50 text-danger" : "border-brand bg-brand text-brand-ink") : "border-border")}>
                          {on && o.v === "ABSENT" ? <X size={16} className="mr-1 inline" /> : null}{o.label}
                        </button>
                      );
                    })}
                  </div>
                  {(marks[w.workerId] === "PRESENT" || marks[w.workerId] === "HALF") && (
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-muted">Overtime hours</span>
                      <div className="flex items-center gap-3">
                        <button aria-label="Less overtime" className="grid size-8 place-items-center rounded-full bg-surface" onClick={() => setOvertime((o) => ({ ...o, [w.workerId]: Math.max(0, (o[w.workerId] ?? 0) - 0.5) }))}>−</button>
                        <span className="w-8 text-center font-semibold tabular-nums">{overtime[w.workerId] ?? 0}</span>
                        <button aria-label="More overtime" className="grid size-8 place-items-center rounded-full bg-surface" onClick={() => setOvertime((o) => ({ ...o, [w.workerId]: Math.min(24, (o[w.workerId] ?? 0) + 0.5) }))}>+</button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </Section>
          )}
        </main>
        <div className="pb-safe fixed inset-x-0 bottom-0 z-40 mx-auto max-w-md space-y-2 border-t border-border bg-bg/95 p-4 backdrop-blur">
          <p className="text-center text-xs text-muted">{count("PRESENT")} present · {count("HALF")} half · {count("ABSENT")} absent{unmarked ? ` · ${unmarked} left` : ""}</p>
          <Button full size="lg" disabled={!workers.length || unmarked > 0 || save.isPending} onClick={() => submit(false)}>Save attendance</Button>
          {unmarked > 0 && workers.length > unmarked && <button className="w-full py-1 text-sm font-semibold text-brand" onClick={() => submit(true)}>Save, finish later</button>}
        </div>
      </>
    );
  }

  // Step 1: site + date
  return (
    <>
      <AppBar back title="Mark attendance" />
      <main className="space-y-6 px-4 pt-2">
        <div className="flex items-center justify-between rounded-card border border-border p-2">
          <button aria-label="Previous day" className="grid size-11 place-items-center rounded-full active:bg-surface" onClick={() => { setDate(addDays(date, -1)); setEdits({}); setOtEdits({}); }}><ChevronLeft /></button>
          <div className="text-center"><p className="text-lg font-semibold">{dayLabel(date)}</p><p className="text-xs text-muted">{date}</p></div>
          <button aria-label="Next day" className="grid size-11 place-items-center rounded-full active:bg-surface disabled:opacity-30" disabled={date >= isoDate()} onClick={() => { setDate(addDays(date, 1)); setEdits({}); setOtEdits({}); }}><ChevronRight /></button>
        </div>
        <div>
          <p className="mb-2 px-1 text-xs font-semibold uppercase tracking-wide text-muted">Choose site</p>
          {!sites ? <ListSkeleton rows={3} /> : sites.length === 0 ? (
            <EmptyState title="No sites yet" hint="Add a site in Settings to start marking attendance." />
          ) : (
            <div className="-mx-4"><Section>{sites.map((s) => <Row key={s.id} title={s.name} onClick={() => { setSiteId(s.id); setEdits({}); setOtEdits({}); setStep(2); }} />)}</Section></div>
          )}
        </div>
      </main>
    </>
  );
}
