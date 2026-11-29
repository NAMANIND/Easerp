"use client";
import { Can } from "@/ui/can";
import { DateRange } from "@/ui/primitives/date-field";
import Link from "next/link";
import { use, useState } from "react";
import { CalendarDays, Gift, HandCoins, Pencil, Plus, Receipt, Share2, Undo2, Wallet } from "lucide-react";
import { daysInMonth, shiftMonth } from "@/features/payroll/calendar";
import { useLedger, useWorker } from "@/features/payroll/hooks";
import { AdvanceSheet, BonusSheet, CashReturnedSheet, CorrectionSheet, PayoutSheet, VoidSheet } from "@/features/payroll/mobile/worker-sheets";
import { EditWorkerSheet, LeftSheet, SiteAssignmentSheet } from "@/features/payroll/mobile/worker-edit";
import { WorkerCalendar } from "@/features/payroll/mobile/worker-calendar";
import { entryLabel, shareText, statementText } from "@/features/payroll/statement-text";
import type { LedgerEntry } from "@/features/payroll/types";
import { isoDate, shortDate, dateTime } from "@/shared/dates";
import { AppBar } from "@/ui/mobile/app-bar";
import { Avatar, Badge, EmptyState, ListSkeleton, Row, Section } from "@/ui/mobile/list";
import { Amount } from "@/ui/mobile/money";
import { Segmented } from "@/ui/mobile/segmented";
import { toast } from "@/ui/mobile/toast";
import { Button } from "@/ui/primitives/button";
import { Chip } from "@/ui/primitives/chip";
import { Sheet } from "@/ui/primitives/sheet";

type Tab = "overview" | "attendance" | "statement" | "details";
type Sheets = null | "pay" | "advance" | "bonus" | "correction" | "returned" | "edit" | "left" | "site";
type Range = "month" | "last" | "all" | "custom";

function rangeOf(r: Range, custom?: { from: string; to: string }): { from?: string; to?: string; label: string } {
  const month = isoDate().slice(0, 7);
  if (r === "custom" && custom) return { from: custom.from, to: custom.to, label: `${custom.from} to ${custom.to}` };
  if (r === "month") return { from: `${month}-01`, label: "This month" };
  if (r === "last") { const m = shiftMonth(month, -1); return { from: `${m}-01`, to: `${m}-${daysInMonth(m)}`, label: "Last month" }; }
  return { label: "All" };
}

export default function WorkerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data: w } = useWorker(id);
  const { data: ledger, isLoading } = useLedger(id);
  const [tab, setTab] = useState<Tab>("overview");
  const [sheet, setSheet] = useState<Sheets>(null);
  const [range, setRange] = useState<Range>("month");
  const [custom, setCustom] = useState({ from: isoDate().slice(0, 7) + "-01", to: isoDate() });
  const r = rangeOf(range, custom);
  const { data: statement } = useLedger(id, { from: r.from, to: r.to });
  const [entry, setEntry] = useState<LedgerEntry | null>(null);
  const [voidId, setVoidId] = useState<string | null>(null);
  const [siteEdit, setSiteEdit] = useState<string | undefined>(undefined);
  const s = ledger?.summary;
  const owes = BigInt(s?.balance ?? "0") < 0n;
  const entries = ledger ? [...ledger.entries].reverse() : [];
  const stEntries = statement ? [...statement.entries].reverse() : [];
  const close = () => setSheet(null);
  const name = w?.name ?? "";

  async function share() {
    if (!statement || !w) return;
    const text = statementText({ worker: w.name, range: r.label, rows: statement.entries, balance: statement.summary.balance });
    const res = await shareText(`${w.name} statement`, text, w.phone);
    if (res === "copied") toast("Statement copied");
    if (res === "failed") toast("Could not share", { tone: "error" });
  }

  return (
    <>
      <AppBar back title={name || "Worker"} />
      <main className="space-y-5 pb-8">
        <div className="flex flex-col items-center gap-1 px-4 pt-2 text-center">
          <Avatar name={name || "?"} />
          {w?.leftOn && <Badge>Left {shortDate(w.leftOn)}</Badge>}
          <p className="mt-1 text-sm text-muted">{owes ? "Worker owes (advance)" : "To pay now"}</p>
          <Amount paise={owes ? (-BigInt(s?.balance ?? "0")).toString() : (s?.toPayNow ?? "0")} tone={owes ? "out" : "none"} className="text-4xl font-bold tracking-tight" />
          {s && BigInt(s.upcoming) > 0n && <p className="text-sm text-muted">+ <Amount paise={s.upcoming} /> upcoming, not due yet</p>}
          {w && BigInt(w.advancesSinceLastPayout) > 0n && <p className="text-xs text-muted">Advances since last payout <Amount paise={w.advancesSinceLastPayout} /></p>}
        </div>

        <div className="grid grid-cols-3 gap-2 px-4">
          <Can p="payroll:pay"><Button onClick={() => setSheet("pay")} disabled={!w} className="h-16 flex-col gap-1 text-sm"><Wallet size={22} />Pay out</Button></Can>
          <Can p="payroll:advance"><Button variant="soft" onClick={() => setSheet("advance")} disabled={!w} className="h-16 flex-col gap-1 text-sm"><HandCoins size={22} />Advance</Button></Can>
          <Can p="payroll:pay"><Button variant="soft" onClick={() => setSheet("bonus")} disabled={!w} className="h-16 flex-col gap-1 text-sm"><Gift size={22} />Bonus</Button></Can>
        </div>
        <div className="grid grid-cols-3 gap-2 px-4">
          <Can p="payroll:pay"><Button variant="outline" size="sm" className="h-10 px-1 text-xs" onClick={() => setSheet("correction")} disabled={!w}>Correction</Button></Can>
          <Can p="payroll:pay"><Button variant="outline" size="sm" className="h-10 px-1 text-xs" onClick={() => setSheet("returned")} disabled={!w}>Cash returned</Button></Can>
          <Can p="payroll:attendance"><Button variant="outline" size="sm" className="h-10 gap-1 px-1 text-xs" onClick={() => setTab("attendance")} disabled={!w}><CalendarDays size={14} />Mark a day</Button></Can>
        </div>

        <Segmented value={tab} onChange={setTab} options={[{ value: "overview", label: "Overview" }, { value: "attendance", label: "Attendance" }, { value: "statement", label: "Statement" }, { value: "details", label: "Details" }]} />

        {tab === "overview" && (
          <>
            <Section title="Sites & rates">
              {w?.sites.filter((x) => x.active).map((x) => (
                <Row key={x.id} title={x.siteName} subtitle={x.cycle.toLowerCase()} trailing={<span><Amount paise={x.ratePerDay ?? "0"} className="font-semibold" /><span className="text-xs text-muted"> /day</span></span>} chevron={false} />
              ))}
              {!w?.sites.some((x) => x.active) && <Row title="No active site" chevron={false} />}
            </Section>
            <Section title="Recent activity">
              {isLoading ? <ListSkeleton rows={3} /> : entries.slice(0, 5).map((e) => <EntryRow key={e.id} e={e} onClick={() => setEntry(e)} />)}
              {!isLoading && entries.length === 0 && <Row title="Nothing yet" chevron={false} />}
            </Section>
          </>
        )}

        {tab === "attendance" && w && <WorkerCalendar workerId={id} name={w.name} />}

        {tab === "statement" && (
          <>
            <div className="flex items-center gap-2 px-4">
              {(["month", "last", "all"] as const).map((v) => <Chip key={v} active={range === v} onClick={() => setRange(v)}>{rangeOf(v).label}</Chip>)}
              <Chip active={range === "custom"} onClick={() => setRange("custom")}><CalendarDays size={14} className="mr-1.5 inline" />Custom</Chip>
              <button onClick={share} aria-label="Share statement" className="ml-auto grid size-10 place-items-center rounded-full text-brand active:bg-surface"><Share2 size={20} /></button>
            </div>
            {range === "custom" && <div className="px-4"><DateRange from={custom.from} to={custom.to} max={isoDate()} onChange={setCustom} /></div>}
            {statement && BigInt(statement.openingBalance) !== 0n && <p className="px-5 text-sm text-muted">Balance brought forward <Amount paise={statement.openingBalance} className="font-semibold text-ink" /></p>}
            {stEntries.length === 0 ? <EmptyState title="No entries in this period" /> : <Section>{stEntries.map((e) => <EntryRow key={e.id} e={e} onClick={() => setEntry(e)} />)}</Section>}
          </>
        )}

        {tab === "details" && w && (
          <>
            <Section title="Details" action={<Can p="payroll:rates"><button onClick={() => setSheet("edit")} className="flex items-center gap-1 text-sm font-semibold text-brand"><Pencil size={14} />Edit</button></Can>}>
              <Row title="Phone" trailing={w.phone ?? "—"} chevron={false} />
              <Row title="Address" trailing={<span className="max-w-48 truncate">{w.address ?? "—"}</span>} chevron={false} />
              <Row title="Joined" trailing={w.joinedOn ? shortDate(w.joinedOn) : "—"} chevron={false} />
              <Row title="Usual payment" trailing={w.payMode ?? "—"} chevron={false} />
              {w.notes && <Row title="Notes" subtitle={w.notes} chevron={false} />}
              <Row title="Status" trailing={w.leftOn ? <Badge>Left {shortDate(w.leftOn)}</Badge> : <Badge tone="success">Active</Badge>} chevron={false} />
            </Section>
            <Section title="Sites, rates & pay cycle" action={<button onClick={() => { setSiteEdit(undefined); setSheet("site"); }} className="flex items-center gap-1 text-sm font-semibold text-brand"><Plus size={14} />Add site</button>}>
              {w.sites.map((x) => (
                <Row key={x.id} onClick={() => { setSiteEdit(x.siteId); setSheet("site"); }} title={x.siteName} subtitle={`${x.cycle.toLowerCase()}${x.active ? "" : " · removed"}`}
                  trailing={x.ratePerDay ? <span><Amount paise={x.ratePerDay} className="font-semibold" /><span className="text-xs text-muted"> /day</span></span> : undefined} />
              ))}
              {w.sites.length === 0 && <Row title="No sites yet" chevron={false} />}
            </Section>
            <div className="px-4">
              <Button full variant={w.leftOn ? "primary" : "outline"} onClick={() => setSheet("left")}>{w.leftOn ? "Bring back" : "Mark as left"}</Button>
            </div>
          </>
        )}
      </main>

      {w && <>
        <PayoutSheet workerId={id} name={w.name} open={sheet === "pay"} onClose={close} summary={s} />
        <AdvanceSheet workerId={id} name={w.name} open={sheet === "advance"} onClose={close} />
        <BonusSheet workerId={id} name={w.name} open={sheet === "bonus"} onClose={close} />
        <CorrectionSheet workerId={id} name={w.name} open={sheet === "correction"} onClose={close} />
        <CashReturnedSheet workerId={id} name={w.name} open={sheet === "returned"} onClose={close} />
        {sheet === "edit" && <EditWorkerSheet worker={w} open onClose={close} />}
        {sheet === "left" && <LeftSheet worker={w} open onClose={close} />}
        {sheet === "site" && <SiteAssignmentSheet key={siteEdit ?? "new"} workerId={id} siteId={siteEdit} current={siteEdit ? w.sites.find((x) => x.siteId === siteEdit) : undefined} open onClose={close} />}
      </>}
      <EntrySheet entry={entry} onClose={() => setEntry(null)} onVoid={(eid) => { setEntry(null); setVoidId(eid); }} />
      <VoidSheet entryId={voidId} open={!!voidId} onClose={() => setVoidId(null)} />
    </>
  );
}

function EntryRow({ e, onClick }: { e: LedgerEntry; onClick: () => void }) {
  const positive = BigInt(e.amount) > 0n;
  return (
    <Row onClick={onClick} chevron={false}
      title={<span className={e.voidedAt ? "line-through text-muted" : ""}>{entryLabel(e.type)}{e.bonusKind ? ` · ${e.bonusKind.toLowerCase()}` : ""}</span>}
      subtitle={`${dateTime(e.date, e.createdAt)}${e.note ? ` · ${e.note}` : ""}${e.voidedAt ? " · deleted" : ""}`}
      trailing={<div className={e.voidedAt ? "opacity-40" : ""}><Amount paise={e.amount} tone={positive ? "in" : "out"} className="font-semibold" /><p className="text-xs text-muted">bal <Amount paise={e.balanceAfter} /></p></div>} />
  );
}

/** One ledger entry: its details, the pay slip for a payout, and void. */
function EntrySheet({ entry, onClose, onVoid }: { entry: LedgerEntry | null; onClose: () => void; onVoid: (id: string) => void }) {
  return (
    <Sheet open={!!entry} onClose={onClose} title={entry ? entryLabel(entry.type) : ""}>
      {entry && (
        <div className="space-y-4">
          <Amount paise={entry.amount} tone={BigInt(entry.amount) > 0n ? "in" : "out"} className="block text-4xl font-bold" />
          <div className="divide-y divide-border rounded-card border border-border">
            <Row chevron={false} title="Date" trailing={dateTime(entry.date, entry.createdAt)} />
            {entry.note && <Row chevron={false} title="Note" trailing={entry.note} />}
            <Row chevron={false} title="Balance after" trailing={<Amount paise={entry.balanceAfter} />} />
            {entry.voidedAt && <Row chevron={false} title="Deleted" subtitle={entry.voidReason ?? undefined} />}
          </div>
          {entry.type === "PAYOUT" && entry.payoutId && (
            <Link href={`/payroll/slips/${entry.payoutId}`} className="flex h-12 items-center justify-center gap-2 rounded-xl bg-brand-soft font-semibold text-brand"><Receipt size={18} />View pay slip</Link>
          )}
          {entry.type === "EARNING" && <p className="text-sm text-muted">Earnings follow attendance. Fix the day in the Days tab to change this.</p>}
          {entry.type !== "EARNING" && !entry.voidedAt && (
            <Can p="payroll:void"><Button full variant="dangerOutline" onClick={() => onVoid(entry.id)}><Undo2 size={18} />Delete this entry</Button></Can>
          )}
        </div>
      )}
    </Sheet>
  );
}
