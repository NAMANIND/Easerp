"use client";
import { DatePickButton } from "@/ui/primitives/date-field";
import Link from "next/link";
import { useState } from "react";
import { Check, ChevronLeft, ChevronRight, HandCoins, MessageSquare, Plus, X } from "lucide-react";
import { useAttendanceDay, useOverview, usePayrollMutation, useSites, useWorkers } from "@/features/payroll/hooks";
import { AdvanceSheet } from "@/features/payroll/mobile/worker-sheets";
import type { AttendanceDay, AttendanceRow, AttendanceStatus, PayCycle } from "@/features/payroll/types";
import { addDays, dayLabel, isoDate } from "@/shared/dates";
import { api, ApiError } from "@/shared/api-client";
import { toPaise } from "@/shared/money";
import { DayPay } from "@/features/payroll/day-pay";
import { useMe } from "@/shared/use-me";
import { AppBar } from "@/ui/mobile/app-bar";
import { Avatar, EmptyState, ListSkeleton, Row, Section } from "@/ui/mobile/list";
import { Amount } from "@/ui/mobile/money";
import { toast } from "@/ui/mobile/toast";
import { cn } from "@/ui/cn";
import { Button } from "@/ui/primitives/button";
import { Chip } from "@/ui/primitives/chip";
import { Field, Input } from "@/ui/primitives/input";
import { Sheet } from "@/ui/primitives/sheet";

type Mark = Exclude<AttendanceStatus, "PENDING"> | null;
const OPTIONS: { v: Exclude<Mark, null>; label: string }[] = [{ v: "PRESENT", label: "Present" }, { v: "HALF", label: "Half" }, { v: "ABSENT", label: "Absent" }];
const CYCLES: [PayCycle, string][] = [["DAILY", "Daily"], ["WEEKLY", "Weekly"], ["MONTHLY", "Monthly"]];

/** A worker added for this day only (or for good) who is not on the site's list. */
interface Guest { workerId: string; name: string; cycle: PayCycle; rate: string; permanent: boolean }

/** Mark attendance, site-wise. Step 1 choose site + date → step 2 mark workers → step 3 done. */
export default function MarkAttendance() {
  const { data: sites } = useSites();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [siteId, setSiteId] = useState<string | null>(null);
  const [date, setDate] = useState(isoDate());
  // Edits made on this screen, layered over what the server already has for this site/day.
  const [edits, setEdits] = useState<Record<string, Mark>>({});
  const [otEdits, setOtEdits] = useState<Record<string, number>>({});
  const [payEdits, setPayEdits] = useState<Record<string, string>>({});
  const { can } = useMe();
  const [noteEdits, setNoteEdits] = useState<Record<string, string>>({});
  const [guests, setGuests] = useState<Guest[]>([]);
  const [noteOpen, setNoteOpen] = useState<string | null>(null);
  const [advanceFor, setAdvanceFor] = useState<{ workerId: string; name: string } | null>(null);
  const [adding, setAdding] = useState(false);
  const { data: day, isFetching } = useAttendanceDay(siteId, date);
  const { data: overview } = useOverview(date);
  const [result, setResult] = useState<AttendanceDay | null>(null);

  const reset = () => { setEdits({}); setPayEdits({}); setOtEdits({}); setNoteEdits({}); setGuests([]); setNoteOpen(null); };

  // Everyone on the site plus anyone added for the day.
  const rows: AttendanceRow[] = [
    ...(day?.workers ?? []),
    ...guests.filter((g) => !day?.workers.some((w) => w.workerId === g.workerId)).map((g): AttendanceRow => ({
      workerId: g.workerId, name: g.name, phone: null, cycle: g.cycle, assigned: false, ratePerDay: null, siteRatePerDay: null, status: null, overtimeHours: 0, note: null, amount: null, yesterday: null, doubleSiteWarning: false,
    })),
  ];
  const markOf = (w: AttendanceRow): Mark => (w.workerId in edits ? edits[w.workerId]! : w.status === "PENDING" ? null : w.status);
  const overtimeOf = (w: AttendanceRow) => (w.workerId in otEdits ? otEdits[w.workerId]! : w.overtimeHours);
  const noteOf = (w: AttendanceRow) => (w.workerId in noteEdits ? noteEdits[w.workerId]! : (w.note ?? ""));

  const save = usePayrollMutation((finishLater: boolean) =>
    api.put<unknown>("/api/v1/attendance", {
      siteId, date,
      entries: rows
        .filter((w) => markOf(w) || finishLater)
        .map((w) => {
          const g = guests.find((x) => x.workerId === w.workerId && !day?.workers.some((d) => d.workerId === x.workerId));
          return {
            workerId: w.workerId, status: markOf(w) ?? "PENDING", overtimeHours: overtimeOf(w) || undefined, note: noteOf(w).trim() || undefined,
            ...(!g && payEdits[w.workerId] && Number(payEdits[w.workerId]) !== Number(w.ratePerDay ?? 0) / 100 ? { dayRate: toPaise(payEdits[w.workerId]!).toString() } : {}),
            ...(g ? { cycle: g.cycle, permanent: g.permanent, ...(g.rate ? { ratePerDay: toPaise(g.rate).toString() } : {}) } : {}),
          };
        }),
    }),
  );

  const unmarked = rows.filter((w) => !markOf(w)).length;
  const count = (s: Mark) => rows.filter((w) => markOf(w) === s).length;
  const siteName = sites?.find((s) => s.id === siteId)?.name ?? "Mark workers";

  async function submit(finishLater: boolean) {
    try {
      await save.mutateAsync(finishLater);
      setResult(await api.get<AttendanceDay>(`/api/v1/attendance?siteId=${siteId}&date=${date}`));
      setStep(3);
    } catch (e) {
      toast(e instanceof ApiError ? (e.fields ? Object.values(e.fields)[0]! : e.message) : "Could not save", { tone: "error" });
    }
  }

  const closeSite = () => {
    setEdits(Object.fromEntries(rows.map((w) => [w.workerId, "ABSENT" as const])));
    setNoteEdits(Object.fromEntries(rows.map((w) => [w.workerId, "Site closed"])));
    toast("Everyone marked absent: Site closed");
  };
  const sameAsYesterday = () => {
    setEdits((cur) => ({ ...cur, ...Object.fromEntries(rows.filter((w) => w.yesterday && w.yesterday !== "PENDING").map((w) => [w.workerId, w.yesterday as Mark])) }));
    toast("Copied yesterday's marks");
  };

  // ── step 3: done ───────────────────────────────────────────────────────────
  if (step === 3 && result) {
    const pending = overview?.sites.filter((s) => !s.done && s.siteId !== siteId && s.assigned > 0) ?? [];
    return (
      <>
        <AppBar title="Attendance saved" />
        <main className="flex flex-col items-center gap-6 px-6 pt-10 text-center">
          <span className="grid size-20 place-items-center rounded-full bg-brand-soft text-brand"><Check size={40} strokeWidth={3} /></span>
          <div>
            <h2 className="text-2xl font-bold">All set for {dayLabel(date).toLowerCase()}</h2>
            <p className="mt-1 text-muted">{siteName}</p>
          </div>
          <div className="grid w-full grid-cols-3 divide-x divide-border rounded-card border border-border">
            {[["Present", result.summary.present], ["Half", result.summary.half], ["Absent", result.summary.absent]].map(([l, n]) => (
              <div key={l} className="p-3"><p className="text-2xl font-bold">{n}</p><p className="text-xs text-muted">{l}</p></div>
            ))}
          </div>
          <p className="text-sm text-muted">Day&apos;s wages <Amount paise={result.summary.wages} className="font-semibold text-ink" />{result.summary.unmarked > 0 && ` · ${result.summary.unmarked} still not marked`}</p>
          {pending.length > 0 && (
            <div className="w-full text-left">
              <p className="mb-2 px-1 text-xs font-semibold uppercase tracking-wide text-muted">Still waiting today</p>
              <div className="divide-y divide-border overflow-hidden rounded-card border border-border">
                {pending.map((p) => (
                  <button key={p.siteId} onClick={() => { reset(); setResult(null); setSiteId(p.siteId); setStep(2); }} className="flex w-full items-center justify-between px-4 py-3 text-left active:bg-surface">
                    <span><span className="block font-medium">{p.siteName}</span><span className="block text-xs text-muted">{p.unmarked} of {p.assigned} not marked</span></span>
                    <ChevronRight size={18} className="text-muted/60" />
                  </button>
                ))}
              </div>
            </div>
          )}
          <div className="w-full space-y-3">
            <Button full size="lg" onClick={() => { reset(); setStep(1); setSiteId(null); setResult(null); }}>Mark another site</Button>
            <Link href="/payroll" className="block py-3 font-semibold text-brand">Done</Link>
          </div>
        </main>
      </>
    );
  }

  // ── step 2: mark workers ───────────────────────────────────────────────────
  if (step === 2 && siteId) {
    return (
      <>
        <AppBar back title={siteName} />
        <main className="space-y-4 pb-44">
          <div className="flex items-center justify-between px-5">
            <p className="font-semibold">{dayLabel(date)}</p>
            <button className="text-sm font-semibold text-brand" onClick={() => setEdits(Object.fromEntries(rows.map((w) => [w.workerId, "PRESENT" as const])))}>Mark all present</button>
          </div>
          <div className="no-scrollbar flex gap-2 overflow-x-auto px-4">
            <Chip onClick={sameAsYesterday}>Same as yesterday</Chip>
            <Chip onClick={closeSite}>Site closed today</Chip>
            <Chip onClick={() => setAdding(true)}><Plus size={14} className="mr-1 inline" />Worker not listed</Chip>
          </div>
          {isFetching && !day ? <ListSkeleton /> : rows.length === 0 ? (
            <EmptyState title="No workers at this site" hint="Add workers and assign them to this site first." action={<Link href="/payroll/workers/new" className="font-semibold text-brand">Add a worker</Link>} />
          ) : (
            <Section>
              {rows.map((w) => (
                <div key={w.workerId} className="space-y-3 px-4 py-3">
                  <div className="flex items-center gap-3">
                    <Avatar name={w.name} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{w.name}</p>
                      <p className="text-xs text-muted">{w.cycle.toLowerCase()}{!w.assigned && guests.some((g) => g.workerId === w.workerId) ? " · for today" : ""}{w.doubleSiteWarning ? " · marked at another site too" : ""}</p>
                    </div>
                    <button aria-label={`Note for ${w.name}`} onClick={() => setNoteOpen(noteOpen === w.workerId ? null : w.workerId)} className={cn("grid size-9 place-items-center rounded-full active:bg-surface", noteOf(w) ? "text-brand" : "text-muted")}><MessageSquare size={18} /></button>
                    <button aria-label={`Advance for ${w.name}`} onClick={() => setAdvanceFor({ workerId: w.workerId, name: w.name })} className="grid size-9 place-items-center rounded-full text-muted active:bg-surface"><HandCoins size={18} /></button>
                  </div>
                  <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label={`Attendance for ${w.name}`}>
                    {OPTIONS.map((o) => {
                      const on = markOf(w) === o.v;
                      return (
                        <button key={o.v} role="radio" aria-checked={on} onClick={() => setEdits((m) => ({ ...m, [w.workerId]: o.v }))}
                          className={cn("h-11 rounded-xl border text-sm font-semibold transition active:scale-95",
                            on ? (o.v === "ABSENT" ? "border-danger bg-red-50 text-danger" : "border-brand bg-brand text-brand-ink") : "border-border")}>
                          {on && o.v === "ABSENT" ? <X size={16} className="mr-1 inline" /> : null}{o.label}
                        </button>
                      );
                    })}
                  </div>
                  {(markOf(w) === "PRESENT" || markOf(w) === "HALF") && !guests.some((g) => g.workerId === w.workerId) && (
                    <DayPay half={markOf(w) === "HALF"} w={w} edit={payEdits[w.workerId]} canEdit={can("payroll:rates")} siteName={siteName} onEdit={(v) => setPayEdits((m) => { const n = { ...m }; if (v === undefined) delete n[w.workerId]; else n[w.workerId] = v; return n; })} />
                  )}
                  {noteOpen === w.workerId && (
                    <Input placeholder="Short note (optional)" value={noteOf(w)} onChange={(e) => setNoteEdits((n) => ({ ...n, [w.workerId]: e.target.value }))} autoFocus />
                  )}
                  {noteOpen !== w.workerId && noteOf(w) && <p className="text-xs text-muted">Note: {noteOf(w)}</p>}
                  {(markOf(w) === "PRESENT" || markOf(w) === "HALF") && (
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-muted">Overtime hours</span>
                      <div className="flex items-center gap-3">
                        <button aria-label="Less overtime" className="grid size-8 place-items-center rounded-full bg-surface" onClick={() => setOtEdits((o) => ({ ...o, [w.workerId]: Math.max(0, overtimeOf(w) - 0.5) }))}>−</button>
                        <span className="w-8 text-center font-semibold tabular-nums">{overtimeOf(w)}</span>
                        <button aria-label="More overtime" className="grid size-8 place-items-center rounded-full bg-surface" onClick={() => setOtEdits((o) => ({ ...o, [w.workerId]: Math.min(24, overtimeOf(w) + 0.5) }))}>+</button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </Section>
          )}
        </main>
        <div className="fixed inset-x-0 bottom-0 z-40 mx-auto max-w-md space-y-2 border-t border-border bg-bg/95 px-4 pb-[calc(env(safe-area-inset-bottom)+0.875rem)] pt-3 backdrop-blur">
          <p className="text-center text-xs text-muted">{count("PRESENT")} present · {count("HALF")} half · {count("ABSENT")} absent{unmarked ? ` · ${unmarked} left` : ""}</p>
          <Button full size="lg" disabled={!rows.length || unmarked > 0 || save.isPending} onClick={() => submit(false)}>{unmarked > 0 ? `Mark ${unmarked} more to save` : "Save attendance"}</Button>
          {unmarked > 0 && rows.length > unmarked && <button className="w-full py-1 text-sm font-semibold text-brand" onClick={() => submit(true)}>Save, finish later</button>}
        </div>

        {advanceFor && <AdvanceSheet workerId={advanceFor.workerId} name={advanceFor.name} open onClose={() => setAdvanceFor(null)} />}
        {adding && <GuestSheet existing={rows.map((r) => r.workerId)} onAdd={(g) => { setGuests((gs) => [...gs, g]); setEdits((m) => ({ ...m, [g.workerId]: "PRESENT" })); setAdding(false); }} onClose={() => setAdding(false)} />}
      </>
    );
  }

  // ── step 1: site + date ────────────────────────────────────────────────────
  const siteStatus = (id: string) => overview?.sites.find((s) => s.siteId === id);
  return (
    <>
      <AppBar back title="Mark attendance" />
      <main className="space-y-6 px-4 pt-2">
        <div className="flex items-center justify-between rounded-card border border-border p-2">
          <button aria-label="Previous day" className="grid size-11 place-items-center rounded-full active:bg-surface" onClick={() => { setDate(addDays(date, -1)); reset(); }}><ChevronLeft /></button>
          <div className="flex items-center gap-1"><DatePickButton value={date} max={isoDate()} label="Pick a date" onChange={(v) => { setDate(v); reset(); }} /><div className="text-center"><p className="text-lg font-semibold">{dayLabel(date)}</p><p className="text-xs text-muted">{date}</p></div></div>
          <button aria-label="Next day" className="grid size-11 place-items-center rounded-full active:bg-surface disabled:opacity-30" disabled={date >= isoDate()} onClick={() => { setDate(addDays(date, 1)); reset(); }}><ChevronRight /></button>
        </div>
        {overview && overview.sitesTotal > 0 && (
          <div className="grid grid-cols-3 divide-x divide-border rounded-card border border-border text-center">
            <div className="p-3"><p className="text-xl font-bold">{overview.sites.reduce((s, x) => s + x.present, 0)}</p><p className="text-xs text-muted">Present</p></div>
            <div className="p-3"><p className="text-xl font-bold">{overview.sites.reduce((s, x) => s + x.half, 0)}</p><p className="text-xs text-muted">Half</p></div>
            <div className="p-3"><p className="text-xl font-bold">{overview.sites.reduce((s, x) => s + x.absent, 0)}</p><p className="text-xs text-muted">Absent</p></div>
          </div>
        )}
        <div>
          <p className="mb-2 px-1 text-xs font-semibold uppercase tracking-wide text-muted">Choose site</p>
          {!sites ? <ListSkeleton rows={3} /> : sites.length === 0 ? (
            <EmptyState title="No sites yet" hint="Add a site in Settings to start marking attendance." />
          ) : (
            <div className="-mx-4"><Section>{sites.map((s) => {
              const st = siteStatus(s.id);
              return <Row key={s.id} title={s.name} subtitle={st ? (st.done ? "Done for the day" : st.assigned ? `${st.unmarked} of ${st.assigned} not marked` : "No workers yet") : undefined}
                trailing={st?.done ? <Check className="text-success" size={20} /> : undefined} onClick={() => { reset(); setSiteId(s.id); setStep(2); }} />;
            })}</Section></div>
          )}
        </div>
        <Link href="/payroll/sheet" className="block text-center text-sm font-semibold text-brand">Open the monthly attendance sheet</Link>
      </main>
    </>
  );
}

/** Add someone who is not on this site's list: for today only, or on the site for good. */
function GuestSheet({ existing, onAdd, onClose }: { existing: string[]; onAdd: (g: Guest) => void; onClose: () => void }) {
  const [q, setQ] = useState("");
  const { data } = useWorkers({ q, filter: "all" });
  const [picked, setPicked] = useState<{ id: string; name: string; cycle: PayCycle; rate: string } | null>(null);
  const [cycle, setCycle] = useState<PayCycle>("DAILY");
  const [rate, setRate] = useState("");
  const [permanent, setPermanent] = useState(false);
  const list = (data ?? []).filter((w) => !existing.includes(w.id));
  return (
    <Sheet open onClose={onClose} title="Worker not listed">
      {!picked ? (
        <div className="space-y-4">
          <Input placeholder="Search worker" value={q} onChange={(e) => setQ(e.target.value)} autoFocus />
          <div className="max-h-72 divide-y divide-border overflow-y-auto rounded-xl border border-border">
            {list.map((w) => {
              const s = w.sites[0];
              return <button key={w.id} onClick={() => { setPicked({ id: w.id, name: w.name, cycle: s?.cycle ?? "DAILY", rate: s?.ratePerDay ? String(Number(s.ratePerDay) / 100) : "" }); setCycle(s?.cycle ?? "DAILY"); setRate(s?.ratePerDay ? String(Number(s.ratePerDay) / 100) : ""); }}
                className="flex w-full items-center gap-3 px-4 py-3 text-left"><Avatar name={w.name} /><span className="font-medium">{w.name}</span></button>;
            })}
            {list.length === 0 && <p className="px-4 py-3 text-sm text-muted">Nobody else found.</p>}
          </div>
          <Link href="/payroll/workers/new" className="block text-center font-semibold text-brand">+ New person</Link>
        </div>
      ) : (
        <div className="space-y-5">
          <p className="font-semibold">{picked.name}</p>
          <div className="flex gap-2"><Chip active={!permanent} onClick={() => setPermanent(false)}>Today only</Chip><Chip active={permanent} onClick={() => setPermanent(true)}>Add to this site</Chip></div>
          <Field label="Rate per day at this site (₹)"><Input value={rate} inputMode="decimal" onChange={(e) => /^\d*(\.\d{0,2})?$/.test(e.target.value) && setRate(e.target.value)} /></Field>
          <div><p className="mb-2 text-sm font-medium text-muted">Paid</p><div className="flex gap-2">{CYCLES.map(([v, l]) => <Chip key={v} active={cycle === v} onClick={() => setCycle(v)}>{l}</Chip>)}</div></div>
          <Button full size="lg" onClick={() => onAdd({ workerId: picked.id, name: picked.name, cycle, rate, permanent })}>Add and mark present</Button>
        </div>
      )}
    </Sheet>
  );
}
