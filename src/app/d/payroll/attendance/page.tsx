"use client";
import { DatePickButton } from "@/ui/primitives/date-field";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight, HandCoins, Plus } from "lucide-react";
import { AdvanceDialog, AttendanceEditDialog } from "@/features/payroll/desktop/dialogs";
import { monthLabel, shiftMonth } from "@/features/payroll/calendar";
import { useAttendanceDay, useOverview, usePayrollMutation, useSheet, useSites, useWorkerMonth, useWorkers } from "@/features/payroll/hooks";
import type { AttendanceRow, AttendanceStatus, PayCycle } from "@/features/payroll/types";
import { api, ApiError } from "@/shared/api-client";
import { addDays, dayLabel, isoDate } from "@/shared/dates";
import { toPaise } from "@/shared/money";
import { DayPay } from "@/features/payroll/day-pay";
import { useMe } from "@/shared/use-me";
import { cn } from "@/ui/cn";
import { Amount } from "@/ui/mobile/money";
import { toast } from "@/ui/mobile/toast";
import { Button } from "@/ui/primitives/button";
import { Chip } from "@/ui/primitives/chip";
import { DField, DInput, DSelect } from "@/ui/desktop/controls";
import { Modal, PageHeader, Panel } from "@/ui/desktop/page";
import { InitialAvatar, MarkSegment, RupeeInput, Stepper, Tabs, type Mark } from "@/ui/desktop/payroll-bits";

const LETTER: Record<AttendanceStatus, string> = { PRESENT: "P", HALF: "H", ABSENT: "A", PENDING: "·" };
const TONE: Record<AttendanceStatus, string> = { PRESENT: "bg-green-100 text-green-800", HALF: "bg-amber-100 text-amber-800", ABSENT: "bg-red-100 text-red-700", PENDING: "bg-surface text-muted" };
const CYCLES: [PayCycle, string][] = [["DAILY", "Daily"], ["WEEKLY", "Weekly"], ["MONTHLY", "Monthly"]];
interface Guest { workerId: string; name: string; cycle: PayCycle; rate: string; permanent: boolean }

function Page() {
  const params = useSearchParams();
  const [tab, setTab] = useState<"day" | "sheet">("day");
  return (
    <>
      <PageHeader title="Attendance" description="Mark who worked, site by site, or fix any day on the monthly sheet." />
      <Tabs value={tab} onChange={setTab} tabs={[{ value: "day", label: "Day" }, { value: "sheet", label: "Month sheet" }]} />
      <div className="mt-6">{tab === "day" ? <DayView presetSite={params.get("siteId")} /> : <MonthSheet />}</div>
    </>
  );
}
export default function AttendancePage() { return <Suspense><Page /></Suspense>; }

// ── Day ─────────────────────────────────────────────────────────────────────
function DayView({ presetSite }: { presetSite: string | null }) {
  const { data: sites } = useSites();
  const [pickedSite, setSite] = useState<string | null>(presetSite);
  const siteId = pickedSite ?? sites?.[0]?.id ?? null;
  const [date, setDate] = useState(isoDate());
  const [edits, setEdits] = useState<Record<string, Mark | null>>({});
  const [ot, setOt] = useState<Record<string, number>>({});
  const [payEdits, setPayEdits] = useState<Record<string, string>>({});
  const { can } = useMe();
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [guests, setGuests] = useState<Guest[]>([]);
  const [advance, setAdvance] = useState<{ workerId: string; name: string } | null>(null);
  const [adding, setAdding] = useState(false);
  const { data: day, isFetching } = useAttendanceDay(siteId, date);
  const { data: overview } = useOverview(date);
  const reset = () => { setEdits({}); setPayEdits({}); setOt({}); setNotes({}); setGuests([]); };

  const rows: AttendanceRow[] = [
    ...(day?.workers ?? []),
    ...guests.filter((g) => !day?.workers.some((w) => w.workerId === g.workerId)).map((g): AttendanceRow => ({ workerId: g.workerId, name: g.name, phone: null, cycle: g.cycle, assigned: false, ratePerDay: null, siteRatePerDay: null, status: null, overtimeHours: 0, note: null, amount: null, yesterday: null, doubleSiteWarning: false })),
  ];
  const markOf = (w: AttendanceRow): Mark | null => (w.workerId in edits ? edits[w.workerId]! : w.status === "PENDING" ? null : (w.status as Mark | null));
  const otOf = (w: AttendanceRow) => (w.workerId in ot ? ot[w.workerId]! : w.overtimeHours);
  const noteOf = (w: AttendanceRow) => (w.workerId in notes ? notes[w.workerId]! : (w.note ?? ""));
  const count = (s: Mark | null) => rows.filter((w) => markOf(w) === s).length;
  const unmarked = rows.filter((w) => !markOf(w)).length;

  const save = usePayrollMutation((finishLater: boolean) => api.put("/api/v1/attendance", {
    siteId, date,
    entries: rows.filter((w) => markOf(w) || finishLater).map((w) => {
      const g = guests.find((x) => x.workerId === w.workerId && !day?.workers.some((d) => d.workerId === x.workerId));
      return { workerId: w.workerId, ...(!g && payEdits[w.workerId] && Number(payEdits[w.workerId]) !== Number(w.ratePerDay ?? 0) / 100 ? { dayRate: toPaise(payEdits[w.workerId]!).toString() } : {}), status: markOf(w) ?? "PENDING", overtimeHours: otOf(w) || undefined, note: noteOf(w).trim() || undefined, ...(g ? { cycle: g.cycle, permanent: g.permanent, ...(g.rate ? { ratePerDay: toPaise(g.rate).toString() } : {}) } : {}) };
    }),
  }));
  async function submit(finishLater: boolean) {
    try { await save.mutateAsync(finishLater); reset(); toast(finishLater ? "Saved, the rest stays not marked" : "Attendance saved"); }
    catch (e) { toast(e instanceof ApiError ? (e.fields ? Object.values(e.fields)[0]! : e.message) : "Could not save", { tone: "error" }); }
  }
  const siteName = sites?.find((s) => s.id === siteId)?.name ?? "";
  const dirty = Object.keys(edits).length + Object.keys(ot).length + Object.keys(payEdits).length + Object.keys(notes).length + guests.length > 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <DSelect value={siteId ?? ""} onChange={(e) => { setSite(e.target.value); reset(); }} className="w-52">{sites?.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</DSelect>
        <div className="flex items-center gap-1">
          <button aria-label="Previous day" onClick={() => { setDate(addDays(date, -1)); reset(); }} className="grid size-10 place-items-center rounded-lg border border-border hover:bg-surface"><ChevronLeft size={16} /></button>
          <DInput type="date" value={date} max={isoDate()} onChange={(e) => { if (e.target.value) { setDate(e.target.value); reset(); } }} className="w-40" aria-label="Date" />
          <button aria-label="Next day" disabled={date >= isoDate()} onClick={() => { setDate(addDays(date, 1)); reset(); }} className="grid size-10 place-items-center rounded-lg border border-border hover:bg-surface disabled:opacity-30"><ChevronRight size={16} /></button>
        </div>
        <span className="text-sm font-medium text-muted">{dayLabel(date)}</span>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <Button size="sm" variant="outline" onClick={() => setEdits(Object.fromEntries(rows.map((w) => [w.workerId, "PRESENT" as Mark])))}>Mark all present</Button>
          <Button size="sm" variant="outline" onClick={() => { setEdits((cur) => ({ ...cur, ...Object.fromEntries(rows.filter((w) => w.yesterday && w.yesterday !== "PENDING").map((w) => [w.workerId, w.yesterday as Mark])) })); toast("Copied yesterday's marks"); }}>Same as yesterday</Button>
          <Button size="sm" variant="outline" onClick={() => { setEdits(Object.fromEntries(rows.map((w) => [w.workerId, "ABSENT" as Mark]))); setNotes(Object.fromEntries(rows.map((w) => [w.workerId, "Site closed"]))); toast("Everyone marked absent: Site closed"); }}>Site closed today</Button>
          <Button size="sm" variant="outline" onClick={() => setAdding(true)}><Plus size={14} />Worker not listed</Button>
        </div>
      </div>

      {overview && overview.sites.some((s) => !s.done && s.siteId !== siteId && s.assigned > 0) && (
        <p className="text-sm text-muted">Still waiting today: {overview.sites.filter((s) => !s.done && s.siteId !== siteId && s.assigned > 0).map((s) => (
          <button key={s.siteId} onClick={() => { setSite(s.siteId); reset(); }} className="mr-3 font-medium text-brand hover:underline">{s.siteName} ({s.unmarked})</button>))}</p>
      )}

      <Panel>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-border bg-surface/60 text-left text-xs font-semibold uppercase tracking-wide text-muted">
              <tr><th className="px-5 py-3">Worker</th><th className="px-3 py-3">Attendance</th><th className="px-3 py-3">Overtime (h)</th><th className="px-3 py-3">Pay for the day</th><th className="px-3 py-3">Note</th><th className="px-5 py-3 text-right">Advance</th></tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map((w) => {
                const m = markOf(w);
                return (
                  <tr key={w.workerId} className={cn(m === null && "bg-amber-50/30")}>
                    <td className="px-5 py-2.5"><div className="flex items-center gap-3"><InitialAvatar name={w.name} /><div><p className="font-medium">{w.name}</p>
                      <p className="text-xs text-muted capitalize">{w.cycle.toLowerCase()}{w.ratePerDay ? <> · <Amount paise={w.ratePerDay} /> /day</> : ""}{!w.assigned && guests.some((g) => g.workerId === w.workerId) ? " · for today" : ""}{w.doubleSiteWarning ? " · also marked at another site" : ""}</p></div></div></td>
                    <td className="px-3 py-2.5"><MarkSegment value={m} onChange={(v) => setEdits((e) => ({ ...e, [w.workerId]: v }))} label={`Attendance for ${w.name}`} /></td>
                    <td className="px-3 py-2.5">{m === "PRESENT" || m === "HALF" ? <Stepper value={otOf(w)} onChange={(v) => setOt((o) => ({ ...o, [w.workerId]: v }))} label="overtime" /> : <span className="text-muted">—</span>}</td>
                    <td className="px-3 py-2.5">{(m === "PRESENT" || m === "HALF") && !guests.some((g) => g.workerId === w.workerId) ? <DayPay compact w={w} edit={payEdits[w.workerId]} canEdit={can("payroll:rates")} siteName={siteName} onEdit={(v) => setPayEdits((x) => { const n = { ...x }; if (v === undefined) delete n[w.workerId]; else n[w.workerId] = v; return n; })} /> : <span className="text-muted">—</span>}</td>
                    <td className="px-3 py-2.5"><DInput value={noteOf(w)} onChange={(e) => setNotes((n) => ({ ...n, [w.workerId]: e.target.value }))} placeholder="Add a note" className="h-8 w-48 text-[13px]" aria-label={`Note for ${w.name}`} /></td>
                    <td className="px-5 py-2.5 text-right"><button aria-label={`Advance for ${w.name}`} title="Give advance" onClick={() => setAdvance({ workerId: w.workerId, name: w.name })} className="grid size-8 place-items-center rounded-md text-muted hover:bg-surface hover:text-brand"><HandCoins size={16} /></button></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {!isFetching && rows.length === 0 && <div className="px-5 py-14 text-center text-sm text-muted">{sites?.length === 0 ? "No sites yet. Add one under Settings." : "No workers at this site. Add workers and assign them here first."}</div>}
          {isFetching && !day && <div className="px-5 py-14 text-center text-sm text-muted">Loading…</div>}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-surface/40 px-5 py-3.5">
          <p className="text-sm text-muted"><b className="text-ink">{count("PRESENT")}</b> present · <b className="text-ink">{count("HALF")}</b> half · <b className="text-ink">{count("ABSENT")}</b> absent{unmarked ? <> · <b className="text-warning">{unmarked} not marked</b></> : null}{day && <> · wages saved so far <Amount paise={day.summary.wages} className="font-medium text-ink" /></>}</p>
          <div className="flex items-center gap-2">
            {unmarked > 0 && rows.length > unmarked && <Button size="sm" variant="outline" disabled={save.isPending} onClick={() => submit(true)}>Save, finish later</Button>}
            <Button size="sm" disabled={!rows.length || unmarked > 0 || save.isPending || !dirty && day?.summary.unmarked === 0} onClick={() => submit(false)}>{unmarked > 0 ? `Mark ${unmarked} more to save` : "Save attendance"}</Button>
          </div>
        </div>
      </Panel>

      {advance && <AdvanceDialog workerId={advance.workerId} name={advance.name} open onClose={() => setAdvance(null)} />}
      {adding && <GuestDialog siteName={siteName} existing={rows.map((r) => r.workerId)} onAdd={(g) => { setGuests((gs) => [...gs, g]); setEdits((m) => ({ ...m, [g.workerId]: "PRESENT" })); setAdding(false); }} onClose={() => setAdding(false)} />}
    </div>
  );
}

function GuestDialog({ siteName, existing, onAdd, onClose }: { siteName: string; existing: string[]; onAdd: (g: Guest) => void; onClose: () => void }) {
  const [q, setQ] = useState("");
  const { data } = useWorkers({ q, filter: "all" });
  const [picked, setPicked] = useState<{ id: string; name: string } | null>(null);
  const [cycle, setCycle] = useState<PayCycle>("DAILY");
  const [rate, setRate] = useState("");
  const [permanent, setPermanent] = useState(false);
  const list = (data ?? []).filter((w) => !existing.includes(w.id));
  return (
    <Modal open onClose={onClose} title={`Worker not listed at ${siteName}`} width="max-w-md">
      {!picked ? (
        <div className="space-y-3">
          <DInput placeholder="Search worker" value={q} onChange={(e) => setQ(e.target.value)} autoFocus />
          <div className="max-h-64 divide-y divide-border overflow-y-auto rounded-lg border border-border">
            {list.map((w) => <button key={w.id} onClick={() => { setPicked({ id: w.id, name: w.name }); const s = w.sites[0]; setCycle(s?.cycle ?? "DAILY"); setRate(s?.ratePerDay ? String(Number(s.ratePerDay) / 100) : ""); }} className="flex w-full items-center gap-3 px-3 py-2.5 text-left hover:bg-surface"><InitialAvatar name={w.name} /><span className="font-medium">{w.name}</span></button>)}
            {list.length === 0 && <p className="px-3 py-3 text-sm text-muted">Nobody else found.</p>}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <p className="font-semibold">{picked.name}</p>
          <div className="flex gap-2"><Chip className="h-8 px-3 text-[13px]" active={!permanent} onClick={() => setPermanent(false)}>Today only</Chip><Chip className="h-8 px-3 text-[13px]" active={permanent} onClick={() => setPermanent(true)}>Add to this site</Chip></div>
          <DField label="Rate per day at this site"><RupeeInput value={rate} onChange={setRate} /></DField>
          <div className="flex gap-2">{CYCLES.map(([v, l]) => <Chip key={v} className="h-8 px-3 text-[13px]" active={cycle === v} onClick={() => setCycle(v)}>{l}</Chip>)}</div>
          <div className="flex justify-end gap-2"><Button variant="ghost" size="sm" onClick={onClose}>Cancel</Button><Button size="sm" onClick={() => onAdd({ workerId: picked.id, name: picked.name, cycle, rate, permanent })}>Add and mark present</Button></div>
        </div>
      )}
    </Modal>
  );
}

// ── Month sheet ─────────────────────────────────────────────────────────────
function MonthSheet() {
  const today = isoDate();
  const { data: sites } = useSites();
  const [pickedSite, setSite] = useState<string | null>(null);
  const [month, setMonth] = useState(today.slice(0, 7));
  const [cell, setCell] = useState<{ workerId: string; name: string; date: string } | null>(null);
  const siteId = pickedSite ?? sites?.[0]?.id ?? null;
  const { data, isLoading } = useSheet(siteId, month);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <DSelect value={siteId ?? ""} onChange={(e) => setSite(e.target.value)} className="w-52">{sites?.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</DSelect>
        <div className="flex items-center gap-2">
          <button aria-label="Previous month" onClick={() => setMonth(shiftMonth(month, -1))} className="grid size-9 place-items-center rounded-lg border border-border hover:bg-surface"><ChevronLeft size={16} /></button>
          <p className="min-w-36 text-center font-semibold">{monthLabel(month)}</p><DatePickButton type="month" value={month} max={today.slice(0, 7)} label="Pick a month" className="size-9 rounded-lg border border-border" onChange={setMonth} />
          <button aria-label="Next month" disabled={month >= today.slice(0, 7)} onClick={() => setMonth(shiftMonth(month, 1))} className="grid size-9 place-items-center rounded-lg border border-border hover:bg-surface disabled:opacity-30"><ChevronRight size={16} /></button>
        </div>
        <p className="ml-auto text-xs text-muted">P present · H half day · A absent · click a cell to mark or fix that day</p>
      </div>
      <Panel>
        {isLoading || !data ? <div className="px-5 py-14 text-center text-sm text-muted">{sites?.length === 0 ? "No sites yet." : "Loading…"}</div> : data.workers.length === 0 ? <div className="px-5 py-14 text-center text-sm text-muted">No workers at this site.</div> : (
          <div className="overflow-x-auto">
            <table className="border-separate border-spacing-0 text-xs">
              <thead><tr>
                <th className="sticky left-0 z-10 min-w-44 border-b border-border bg-surface px-5 py-2.5 text-left font-semibold text-muted">Worker</th>
                {Array.from({ length: data.daysInMonth }, (_, i) => <th key={i} className="min-w-8 border-b border-border bg-surface px-0.5 py-2.5 font-semibold text-muted">{i + 1}</th>)}
                <th className="min-w-14 border-b border-border bg-surface px-3 py-2.5 font-semibold text-muted">Days</th><th className="min-w-24 border-b border-border bg-surface px-4 py-2.5 text-right font-semibold text-muted">Earned</th>
              </tr></thead>
              <tbody>
                {data.workers.map((w) => (
                  <tr key={w.workerId} className="hover:bg-surface/40">
                    <td className="sticky left-0 z-10 border-b border-border bg-bg px-5 py-1.5 text-sm font-medium">{w.name}</td>
                    {Array.from({ length: data.daysInMonth }, (_, i) => {
                      const iso = `${month}-${String(i + 1).padStart(2, "0")}`;
                      const d = w.days[iso];
                      return <td key={iso} className="border-b border-border p-0.5"><button aria-label={`${w.name} ${iso}`} onClick={() => setCell({ workerId: w.workerId, name: w.name, date: iso })} className={cn("grid size-7 place-items-center rounded-md font-bold transition hover:ring-2 hover:ring-brand/40", d ? TONE[d.status] : "text-border", iso > today && "opacity-40")}>{d ? LETTER[d.status] : "–"}</button></td>;
                    })}
                    <td className="border-b border-border px-3 text-center text-sm font-semibold tabular-nums">{w.daysWorked}</td>
                    <td className="border-b border-border px-4 text-right text-sm"><Amount paise={w.earned} className="font-medium" /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
      {cell && siteId && <CellEditor key={`${cell.workerId}-${cell.date}`} siteId={siteId} siteName={sites?.find((s) => s.id === siteId)?.name ?? ""} cell={cell} month={month} onClose={() => setCell(null)} />}
    </div>
  );
}

/** Loads the worker's month so overtime and notes already saved are kept when a day is edited. */
function CellEditor({ siteId, siteName, cell, month, onClose }: { siteId: string; siteName: string; cell: { workerId: string; name: string; date: string }; month: string; onClose: () => void }) {
  const { data } = useWorkerMonth(cell.workerId, month);
  if (!data) return null;
  const marks = data.days.filter((d) => d.date === cell.date && d.siteId === siteId);
  const sites = data.sites.some((s) => s.siteId === siteId) ? data.sites : [{ siteId, siteName, cycle: "DAILY" as const }, ...data.sites];
  return <AttendanceEditDialog workerId={cell.workerId} name={cell.name} date={cell.date} sites={sites.filter((s) => s.siteId === siteId)} marks={marks} lastPayoutDate={data.lastPayoutDate} open onClose={onClose} />;
}
