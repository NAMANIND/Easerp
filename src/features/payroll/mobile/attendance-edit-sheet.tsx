"use client";
import { useState } from "react";
import { AlertTriangle } from "lucide-react";
import { api, ApiError } from "@/shared/api-client";
import { dayLabel, shortDate } from "@/shared/dates";
import { cn } from "@/ui/cn";
import { toast } from "@/ui/mobile/toast";
import { Button } from "@/ui/primitives/button";
import { Field, Input } from "@/ui/primitives/input";
import { Sheet } from "@/ui/primitives/sheet";
import { usePayrollMutation } from "../hooks";
import type { AttendanceStatus, MonthDay } from "../types";

type Mark = Exclude<AttendanceStatus, "PENDING">;
const OPTIONS: { v: Mark; label: string }[] = [{ v: "PRESENT", label: "Present" }, { v: "HALF", label: "Half" }, { v: "ABSENT", label: "Absent" }];

interface Props {
  workerId: string;
  name: string;
  date: string;
  /** Sites this worker can be marked at. */
  sites: { siteId: string; siteName: string }[];
  /** Marks already on this date (any site). */
  marks: MonthDay[];
  lastPayoutDate: string | null;
  open: boolean;
  onClose: () => void;
}

/** Mark, fix or remove one worker's day. Used by the worker calendar and the monthly sheet. */
export function AttendanceEditSheet(props: Props) {
  // Remount per date/site so the form always starts from what is saved.
  return <Inner key={`${props.date}-${props.marks.map((m) => m.siteId + m.status).join(",")}-${props.open}`} {...props} />;
}

function Inner({ workerId, name, date, sites, marks, lastPayoutDate, open, onClose }: Props) {
  const firstSite = marks[0]?.siteId ?? sites[0]?.siteId ?? "";
  const [siteId, setSiteId] = useState(firstSite);
  const saved = marks.find((m) => m.siteId === siteId);
  const [status, setStatus] = useState<Mark | null>(saved && saved.status !== "PENDING" ? (saved.status as Mark) : null);
  const [overtime, setOvertime] = useState(saved?.overtimeHours ?? 0);
  const [note, setNote] = useState(saved?.note ?? "");

  const pick = (id: string) => {
    setSiteId(id);
    const m = marks.find((x) => x.siteId === id);
    setStatus(m && m.status !== "PENDING" ? (m.status as Mark) : null);
    setOvertime(m?.overtimeHours ?? 0);
    setNote(m?.note ?? "");
  };

  const m = usePayrollMutation((next: { status: AttendanceStatus }) =>
    api.put<{ warnings: { message: string }[] }>("/api/v1/attendance", {
      siteId, date,
      entries: [{ workerId, status: next.status, overtimeHours: next.status === "PRESENT" || next.status === "HALF" ? overtime || undefined : undefined, note: note.trim() || undefined }],
    }),
  );
  const run = (next: AttendanceStatus, done: string) =>
    m.mutate({ status: next }, {
      onSuccess: (r) => { toast(r.warnings?.[0]?.message ?? done); onClose(); },
      onError: (e) => toast(e instanceof ApiError ? (e.fields ? Object.values(e.fields)[0]! : e.message) : "Could not save", { tone: "error" }),
    });
  const beforePayout = !!lastPayoutDate && date <= lastPayoutDate;

  return (
    <Sheet open={open} onClose={onClose} title={`${name} · ${dayLabel(date)}`}>
      <div className="space-y-5">
        {sites.length === 0 && <p className="rounded-xl bg-surface px-4 py-3 text-sm text-muted">This worker is not assigned to a site yet. Add a site under Details first.</p>}
        {sites.length > 1 && (
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Site">
            {sites.map((s) => (
              <button key={s.siteId} role="radio" aria-checked={siteId === s.siteId} onClick={() => pick(s.siteId)}
                className={cn("h-10 rounded-full border px-4 text-sm font-medium", siteId === s.siteId ? "border-brand bg-brand-soft text-brand" : "border-border")}>{s.siteName}</button>
            ))}
          </div>
        )}
        {sites.length === 1 && <p className="text-sm text-muted">{sites[0]!.siteName}</p>}

        <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Attendance">
          {OPTIONS.map((o) => {
            const on = status === o.v;
            return (
              <button key={o.v} role="radio" aria-checked={on} onClick={() => setStatus(o.v)}
                className={cn("h-12 rounded-xl border font-semibold transition active:scale-95", on ? (o.v === "ABSENT" ? "border-danger bg-red-50 text-danger" : "border-brand bg-brand text-brand-ink") : "border-border")}>{o.label}</button>
            );
          })}
        </div>

        {(status === "PRESENT" || status === "HALF") && (
          <div className="flex items-center justify-between">
            <span className="text-sm text-muted">Overtime hours</span>
            <div className="flex items-center gap-3">
              <button aria-label="Less overtime" className="grid size-9 place-items-center rounded-full bg-surface" onClick={() => setOvertime(Math.max(0, overtime - 0.5))}>−</button>
              <span className="w-10 text-center text-lg font-semibold tabular-nums">{overtime}</span>
              <button aria-label="More overtime" className="grid size-9 place-items-center rounded-full bg-surface" onClick={() => setOvertime(Math.min(24, overtime + 0.5))}>+</button>
            </div>
          </div>
        )}
        <Field label="Note (optional)"><Input value={note} onChange={(e) => setNote(e.target.value)} /></Field>

        {beforePayout && (
          <p className="flex items-start gap-2 rounded-xl bg-amber-50 px-4 py-3 text-sm text-warning">
            <AlertTriangle size={18} className="mt-0.5 shrink-0" />This day is before the last payout ({shortDate(lastPayoutDate!)}). Changing it changes the balance.
          </p>
        )}

        <div className="space-y-2">
          <Button full size="lg" disabled={!status || !siteId || m.isPending} onClick={() => run(status!, "Saved")}>Save</Button>
          {saved && saved.status !== "PENDING" && (
            <button disabled={m.isPending} onClick={() => run("PENDING", "Mark removed")} className="w-full py-2 text-sm font-semibold text-danger">Remove this mark</button>
          )}
        </div>
      </div>
    </Sheet>
  );
}
