"use client";
import { Can } from "@/ui/can";
import { DInput } from "@/ui/desktop/controls";
import Link from "next/link";
import { use, useState } from "react";
import { ArrowLeft, Pencil, Plus, Printer, Receipt, Share2, Undo2 } from "lucide-react";
import { daysInMonth, shiftMonth } from "@/features/payroll/calendar";
import { AdvanceDialog, BonusDialog, CashReturnedDialog, CorrectionDialog, EditWorkerDialog, LeftDialog, PayoutDialog, SiteDialog, VoidDialog } from "@/features/payroll/desktop/dialogs";
import { DesktopWorkerCalendar } from "@/features/payroll/desktop/worker-calendar";
import { useLedger, useWorker } from "@/features/payroll/hooks";
import { entryLabel, shareText, statementText } from "@/features/payroll/statement-text";
import type { LedgerEntry } from "@/features/payroll/types";
import { isoDate, shortDate, dateTime } from "@/shared/dates";
import { Amount } from "@/ui/mobile/money";
import { toast } from "@/ui/mobile/toast";
import { Button } from "@/ui/primitives/button";
import { DataTable, Panel, StatusPill } from "@/ui/desktop/page";
import { FilterPill, Tabs } from "@/ui/desktop/payroll-bits";

type Tab = "overview" | "days" | "statement" | "details";
type Dlg = null | "pay" | "advance" | "bonus" | "correction" | "returned" | "edit" | "left" | "site";
type Range = "month" | "last" | "all" | "custom";

function rangeOf(r: Range, custom?: { from: string; to: string }): { from?: string; to?: string; label: string } {
  const month = isoDate().slice(0, 7);
  if (r === "custom" && custom) return { from: custom.from, to: custom.to, label: `${custom.from} to ${custom.to}` };
  if (r === "month") return { from: `${month}-01`, label: "This month" };
  if (r === "last") { const m = shiftMonth(month, -1); return { from: `${m}-01`, to: `${m}-${daysInMonth(m)}`, label: "Last month" }; }
  return { label: "All time" };
}
const PRINT_CSS = `@media print { aside, header, nav, [aria-live], .no-print { display: none !important } body { background: #fff } }`;

export default function WorkerProfile({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data: w } = useWorker(id);
  const { data: ledger } = useLedger(id);
  const [tab, setTab] = useState<Tab>("overview");
  const [dlg, setDlg] = useState<Dlg>(null);
  const [range, setRange] = useState<Range>("month");
  const [custom, setCustom] = useState({ from: isoDate().slice(0, 7) + "-01", to: isoDate() });
  const r = rangeOf(range, custom);
  const { data: statement } = useLedger(id, { from: r.from, to: r.to });
  const [voidId, setVoidId] = useState<string | null>(null);
  const [siteEdit, setSiteEdit] = useState<string | undefined>();
  const s = ledger?.summary;
  const owes = BigInt(s?.balance ?? "0") < 0n;
  const entries = ledger ? [...ledger.entries].reverse() : [];
  const stEntries = statement ? [...statement.entries].reverse() : [];
  const close = () => setDlg(null);

  async function share() {
    if (!statement || !w) return;
    const res = await shareText(`${w.name} statement`, statementText({ worker: w.name, range: r.label, rows: statement.entries, balance: statement.summary.balance }), w.phone);
    if (res === "copied") toast("Statement copied to clipboard");
    if (res === "failed") toast("Could not share", { tone: "error" });
  }

  const entryColumns = (withActions: boolean) => [
    { key: "date", header: "Date", cell: (e: LedgerEntry & { id: string }) => <span className="text-muted">{dateTime(e.date, e.createdAt)}</span> },
    { key: "type", header: "Entry", cell: (e: LedgerEntry & { id: string }) => <span className={e.voidedAt ? "text-muted line-through" : "font-medium"}>{entryLabel(e.type)}{e.bonusKind ? ` · ${e.bonusKind.toLowerCase()}` : ""}</span> },
    { key: "note", header: "Note", cell: (e: LedgerEntry & { id: string }) => <span className="text-muted">{e.note ?? ""}{e.voidedAt ? ` voided: ${e.voidReason ?? ""}` : ""}</span> },
    { key: "amt", header: "Amount", align: "right" as const, cell: (e: LedgerEntry & { id: string }) => <span className={e.voidedAt ? "opacity-40" : ""}><Amount paise={e.amount} tone={BigInt(e.amount) > 0n ? "in" : "out"} className="font-semibold" /></span> },
    { key: "bal", header: "Balance", align: "right" as const, cell: (e: LedgerEntry & { id: string }) => <Amount paise={e.balanceAfter} className="text-muted" /> },
    ...(withActions ? [{ key: "act", header: "", align: "right" as const, cell: (e: LedgerEntry & { id: string }) => (
      <span className="no-print inline-flex items-center gap-1">
        {e.type === "PAYOUT" && e.payoutId && <Link href={`/payroll/slips/${e.payoutId}`} className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-brand hover:bg-brand-soft"><Receipt size={13} />Slip</Link>}
        <Can p="payroll:void">{e.type !== "EARNING" && !e.voidedAt && <button onClick={() => setVoidId(e.id)} className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-muted hover:bg-surface hover:text-danger"><Undo2 size={13} />Void</button>}</Can>
      </span>) }] : []),
  ];

  return (
    <>
      <style>{PRINT_CSS}</style>
      <Link href="/payroll/workers" className="no-print mb-4 inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink"><ArrowLeft size={14} />Workers</Link>

      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-4">
          <span className="grid size-14 place-items-center rounded-full bg-brand-soft text-lg font-semibold text-brand">{(w?.name ?? "?").slice(0, 1)}</span>
          <div>
            <div className="flex items-center gap-3"><h1 className="text-2xl font-semibold tracking-tight">{w?.name ?? "Worker"}</h1>{w && <StatusPill status={w.leftOn ? "ARCHIVED" : "ACTIVE"} />}</div>
            <p className="text-sm text-muted">{[w?.phone, w?.sites.filter((x) => x.active).map((x) => x.siteName).join(", ")].filter(Boolean).join(" · ") || "No contact or site yet"}</p>
          </div>
        </div>
        <div className="no-print flex flex-wrap items-center gap-2">
          <Can p="payroll:pay"><Button size="sm" disabled={!w} onClick={() => setDlg("pay")}>Pay out</Button></Can>
          <Can p="payroll:advance"><Button size="sm" variant="outline" disabled={!w} onClick={() => setDlg("advance")}>Give advance</Button></Can>
          <Can p="payroll:pay"><Button size="sm" variant="outline" disabled={!w} onClick={() => setDlg("bonus")}>Bonus</Button></Can>
          <Can p="payroll:pay"><Button size="sm" variant="outline" disabled={!w} onClick={() => setDlg("correction")}>Correction</Button></Can>
          <Can p="payroll:pay"><Button size="sm" variant="outline" disabled={!w} onClick={() => setDlg("returned")}>Cash returned</Button></Can>
        </div>
      </div>

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-border bg-bg p-5"><p className="text-sm text-muted">{owes ? "Worker owes (advance)" : "To pay now"}</p><Amount paise={owes ? (-BigInt(s?.balance ?? "0")).toString() : (s?.toPayNow ?? "0")} tone={owes ? "out" : "none"} className="text-3xl font-semibold tracking-tight" /></div>
        <div className="rounded-xl border border-border bg-bg p-5"><p className="text-sm text-muted">Upcoming, not due yet</p><Amount paise={s?.upcoming ?? "0"} className="text-3xl font-semibold tracking-tight" /></div>
        <div className="rounded-xl border border-border bg-bg p-5"><p className="text-sm text-muted">Total balance</p><Amount paise={s?.balance ?? "0"} className="text-3xl font-semibold tracking-tight" /></div>
        <div className="rounded-xl border border-border bg-bg p-5"><p className="text-sm text-muted">Advances since last payout</p><Amount paise={w?.advancesSinceLastPayout ?? "0"} className="text-3xl font-semibold tracking-tight" /></div>
      </div>

      <div className="no-print"><Tabs value={tab} onChange={setTab} tabs={[{ value: "overview", label: "Overview" }, { value: "days", label: "Attendance" }, { value: "statement", label: "Statement" }, { value: "details", label: "Details" }]} /></div>
      <div className="mt-6">
        {tab === "overview" && (
          <div className="grid gap-6 xl:grid-cols-5">
            <Panel title="Recent activity" className="xl:col-span-3">
              <DataTable rows={entries.slice(0, 8)} loading={!ledger} empty="Nothing yet" columns={entryColumns(true)} />
            </Panel>
            <Panel title="Sites & rates" className="xl:col-span-2">
              <DataTable rows={w?.sites.filter((x) => x.active)} loading={!w} empty="No active site. Add one under Details."
                columns={[{ key: "site", header: "Site", cell: (x) => <span className="font-medium">{x.siteName}</span> }, { key: "cycle", header: "Cycle", cell: (x) => <span className="capitalize text-muted">{x.cycle.toLowerCase()}</span> }, { key: "rate", header: "Rate", align: "right", cell: (x) => <span><Amount paise={x.ratePerDay} className="font-semibold" /><span className="text-xs text-muted"> /day</span></span> }]} />
            </Panel>
          </div>
        )}

        {tab === "days" && w && <Panel className="p-6"><DesktopWorkerCalendar workerId={id} name={w.name} /></Panel>}

        {tab === "statement" && (
          <Panel title="Statement" action={
            <div className="no-print flex items-center gap-2">
              {(["month", "last", "all"] as const).map((v) => <FilterPill key={v} active={range === v} onClick={() => setRange(v)}>{rangeOf(v).label}</FilterPill>)}
              <FilterPill active={range === "custom"} onClick={() => setRange("custom")}>Custom…</FilterPill>
              {range === "custom" && <span className="flex items-center gap-2"><DInput type="date" className="w-40" value={custom.from} max={custom.to} onChange={(e) => e.target.value && setCustom({ ...custom, from: e.target.value })} aria-label="From" /><span className="text-muted">to</span><DInput type="date" className="w-40" value={custom.to} min={custom.from} max={isoDate()} onChange={(e) => e.target.value && setCustom({ ...custom, to: e.target.value })} aria-label="To" /></span>}
              <Button size="sm" variant="outline" onClick={share}><Share2 size={14} />Share</Button><Button size="sm" variant="outline" onClick={() => window.print()}><Printer size={14} />Print</Button>
            </div>}>
            {statement && BigInt(statement.openingBalance) !== 0n && <p className="border-b border-border px-5 py-2.5 text-sm text-muted">Balance brought forward <Amount paise={statement.openingBalance} className="font-semibold text-ink" /></p>}
            <DataTable rows={stEntries} loading={!statement} empty="No entries in this period" columns={entryColumns(true)} />
          </Panel>
        )}

        {tab === "details" && w && (
          <div className="grid gap-6 xl:grid-cols-5">
            <Panel title="Details" className="xl:col-span-2" action={<Button size="sm" variant="outline" onClick={() => setDlg("edit")}><Pencil size={14} />Edit</Button>}>
              <dl className="divide-y divide-border text-sm">
                {([["Phone", w.phone ?? "—"], ["Address", w.address ?? "—"], ["Joined", w.joinedOn ? shortDate(w.joinedOn) : "—"], ["Usual payment", w.payMode ?? "—"], ["Notes", w.notes ?? "—"]] as const).map(([k, v]) => <div key={k} className="flex justify-between gap-6 px-5 py-3"><dt className="text-muted">{k}</dt><dd className="text-right font-medium">{v}</dd></div>)}
              </dl>
              <div className="border-t border-border p-4"><Button size="sm" variant={w.leftOn ? "primary" : "outline"} onClick={() => setDlg("left")}>{w.leftOn ? "Bring back" : "Mark as left"}</Button></div>
            </Panel>
            <Panel title="Sites, rates & pay cycle" className="xl:col-span-3" action={<Button size="sm" variant="outline" onClick={() => { setSiteEdit(undefined); setDlg("site"); }}><Plus size={14} />Add site</Button>}>
              <DataTable rows={w.sites} empty="No sites yet" onRowClick={(x) => { setSiteEdit(x.siteId); setDlg("site"); }}
                columns={[{ key: "site", header: "Site", cell: (x) => <span className="font-medium">{x.siteName}</span> }, { key: "cycle", header: "Pay cycle", cell: (x) => <span className="capitalize text-muted">{x.cycle.toLowerCase()}</span> }, { key: "rate", header: "Rate", align: "right", cell: (x) => <Amount paise={x.ratePerDay} className="font-semibold" /> }, { key: "st", header: "", align: "right", cell: (x) => x.active ? <span className="text-xs text-success">Active</span> : <span className="text-xs text-muted">Removed</span> }]} />
            </Panel>
          </div>
        )}
      </div>

      {w && <>
        {dlg === "pay" && <PayoutDialog workerId={id} name={w.name} summary={s} open onClose={close} />}
        {dlg === "advance" && <AdvanceDialog workerId={id} name={w.name} open onClose={close} />}
        {dlg === "bonus" && <BonusDialog workerId={id} name={w.name} open onClose={close} />}
        {dlg === "correction" && <CorrectionDialog workerId={id} name={w.name} open onClose={close} />}
        {dlg === "returned" && <CashReturnedDialog workerId={id} name={w.name} open onClose={close} />}
        {dlg === "edit" && <EditWorkerDialog worker={w} open onClose={close} />}
        {dlg === "left" && <LeftDialog worker={w} open onClose={close} />}
        {dlg === "site" && <SiteDialog key={siteEdit ?? "new"} workerId={id} siteId={siteEdit} current={siteEdit ? w.sites.find((x) => x.siteId === siteEdit) : undefined} open onClose={close} />}
      </>}
      {voidId && <VoidDialog entryId={voidId} open onClose={() => setVoidId(null)} />}
    </>
  );
}
