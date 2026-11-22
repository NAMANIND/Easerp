"use client";
import { use, useState } from "react";
import { Gift, HandCoins, Wallet } from "lucide-react";
import { useLedger, useWorker } from "@/features/payroll/hooks";
import type { LedgerEntry } from "@/features/payroll/types";
import { AdvanceSheet, BonusSheet, PayoutSheet, VoidSheet } from "@/features/payroll/mobile/worker-sheets";
import { shortDate } from "@/shared/dates";
import { AppBar } from "@/ui/mobile/app-bar";
import { Avatar, Badge, EmptyState, ListSkeleton, Row, Section } from "@/ui/mobile/list";
import { Amount } from "@/ui/mobile/money";
import { Segmented } from "@/ui/mobile/segmented";
import { Button } from "@/ui/primitives/button";

const LABEL: Record<LedgerEntry["type"], string> = { EARNING: "Day earning", BONUS: "Bonus", CASH_RETURNED: "Cash returned", CORRECTION: "Correction", ADVANCE: "Advance", PAYOUT: "Payout" };
type Tab = "overview" | "statement" | "details";

export default function WorkerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data: w } = useWorker(id);
  const { data: ledger, isLoading } = useLedger(id);
  const [tab, setTab] = useState<Tab>("overview");
  const [sheet, setSheet] = useState<null | "pay" | "advance" | "bonus">(null);
  const [voidId, setVoidId] = useState<string | null>(null);
  const s = ledger?.summary;
  const toPay = BigInt(s?.toPayNow ?? "0");
  const owes = BigInt(s?.balance ?? "0") < 0n;
  const entries = ledger ? [...ledger.entries].reverse() : [];
  const close = () => setSheet(null);

  return (
    <>
      <AppBar back title={w?.name ?? "Worker"} />
      <main className="space-y-5 pb-8">
        <div className="flex flex-col items-center gap-1 px-4 pt-2 text-center">
          <Avatar name={w?.name ?? "?"} />
          <p className="mt-1 text-sm text-muted">{owes ? "Advance to recover" : "To pay now"}</p>
          <Amount paise={owes ? (-BigInt(s?.balance ?? "0")).toString() : (s?.toPayNow ?? "0")} tone={owes ? "out" : "none"} className="text-4xl font-bold tracking-tight" />
          {s && BigInt(s.upcoming) > 0n && <p className="text-sm text-muted">+ <Amount paise={s.upcoming} /> upcoming</p>}
        </div>

        <div className="grid grid-cols-3 gap-2 px-4">
          <Button onClick={() => setSheet("pay")} disabled={!w} className="h-16 flex-col gap-1 text-sm"><Wallet size={22} />Pay out</Button>
          <Button variant="soft" onClick={() => setSheet("advance")} disabled={!w} className="h-16 flex-col gap-1 text-sm"><HandCoins size={22} />Advance</Button>
          <Button variant="soft" onClick={() => setSheet("bonus")} disabled={!w} className="h-16 flex-col gap-1 text-sm"><Gift size={22} />Bonus</Button>
        </div>

        <Segmented value={tab} onChange={setTab} options={[{ value: "overview", label: "Overview" }, { value: "statement", label: "Statement" }, { value: "details", label: "Details" }]} />

        {tab === "overview" && (
          <>
            <Section title="Sites & rates">
              {w?.sites.filter((x) => x.active).map((x) => (
                <Row key={x.id} title={x.siteName} subtitle={x.cycle.toLowerCase()} trailing={<span><Amount paise={x.ratePerDay} className="font-semibold" /><span className="text-xs text-muted"> /day</span></span>} chevron={false} />
              ))}
              {!w?.sites.some((x) => x.active) && <Row title="No active site" chevron={false} />}
            </Section>
            <Section title="Recent activity">
              {isLoading ? <ListSkeleton rows={3} /> : entries.slice(0, 5).map((e) => <EntryRow key={e.id} e={e} />)}
              {!isLoading && entries.length === 0 && <Row title="Nothing yet" chevron={false} />}
            </Section>
          </>
        )}

        {tab === "statement" && (
          entries.length === 0 && !isLoading ? <EmptyState title="No entries yet" /> : (
            <Section>{entries.map((e) => <EntryRow key={e.id} e={e} onVoid={e.type === "EARNING" || e.voidedAt ? undefined : () => setVoidId(e.id)} />)}</Section>
          )
        )}

        {tab === "details" && w && (
          <Section>
            <Row title="Phone" trailing={w.phone ?? "—"} chevron={false} />
            <Row title="Joined" trailing={w.joinedOn ? shortDate(w.joinedOn) : "—"} chevron={false} />
            <Row title="Preferred pay" trailing={w.payMode ?? "—"} chevron={false} />
            <Row title="Status" trailing={w.leftOn ? <Badge>Left {shortDate(w.leftOn)}</Badge> : <Badge tone="success">Active</Badge>} chevron={false} />
          </Section>
        )}
      </main>

      {w && <>
        <PayoutSheet workerId={id} name={w.name} open={sheet === "pay"} onClose={close} summary={s} />
        <AdvanceSheet workerId={id} name={w.name} open={sheet === "advance"} onClose={close} />
        <BonusSheet workerId={id} name={w.name} open={sheet === "bonus"} onClose={close} />
      </>}
      <VoidSheet entryId={voidId} open={!!voidId} onClose={() => setVoidId(null)} />
      {toPay < 0n && null}
    </>
  );
}

function EntryRow({ e, onVoid }: { e: LedgerEntry; onVoid?: () => void }) {
  const positive = BigInt(e.amount) > 0n;
  return (
    <Row onClick={onVoid} chevron={false}
      title={<span className={e.voidedAt ? "line-through text-muted" : ""}>{LABEL[e.type]}</span>}
      subtitle={`${shortDate(e.date)}${e.note ? ` · ${e.note}` : ""}${e.voidedAt ? " · voided" : ""}`}
      trailing={<div className={e.voidedAt ? "opacity-40" : ""}><Amount paise={e.amount} tone={positive ? "in" : "out"} className="font-semibold" /><p className="text-xs text-muted">bal <Amount paise={e.balanceAfter} /></p></div>} />
  );
}
