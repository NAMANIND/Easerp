"use client";
import { useState } from "react";
import Link from "next/link";
import { useMoneyReport } from "@/features/money/hooks";
import { monthBounds } from "@/features/money/period";
import { fundTypeLabel, type RankRow } from "@/features/money/types";
import { isoDate, shortDate } from "@/shared/dates";
import { AppBar } from "@/ui/mobile/app-bar";
import { Badge, Row, Section, Skeleton } from "@/ui/mobile/list";
import { Amount } from "@/ui/mobile/money";
import { Chip } from "@/ui/primitives/chip";

type Period = "this" | "last" | "custom";

/** Ranked rows with a bar showing each one's share of the total. */
function Bars({ rows, total }: { rows: RankRow[]; total: string }) {
  const t = BigInt(total);
  return (
    <>
      {rows.map((r) => (
        <div key={r.key ?? r.name} className="px-4 py-3">
          <div className="flex items-center justify-between gap-3"><span className="truncate font-medium">{r.name}</span><Amount paise={r.amount} className="font-semibold" /></div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface"><div className="h-full rounded-full bg-brand" style={{ width: `${t > 0n ? Math.min(100, Number((BigInt(r.amount) * 100n) / t)) : 0}%` }} /></div>
        </div>
      ))}
    </>
  );
}

export default function ReportPage() {
  const [period, setPeriod] = useState<Period>("this");
  const [custom, setCustom] = useState({ from: monthBounds(0).from, to: isoDate() });
  const { from, to } = period === "this" ? monthBounds(0) : period === "last" ? monthBounds(1) : custom;
  const { data: r, isLoading } = useMoneyReport(from, to);

  return (
    <>
      <AppBar back title="Money report" />
      <main className="space-y-6 pb-10">
        <div className="no-scrollbar flex gap-2 overflow-x-auto px-4">
          <Chip active={period === "this"} onClick={() => setPeriod("this")}>This month</Chip>
          <Chip active={period === "last"} onClick={() => setPeriod("last")}>Last month</Chip>
          <Chip active={period === "custom"} onClick={() => setPeriod("custom")}>Custom</Chip>
        </div>
        {period === "custom" && (
          <div className="mx-4 grid grid-cols-2 gap-3">
            <label className="space-y-1 text-sm text-muted">From<input type="date" max={custom.to} value={custom.from} onChange={(e) => e.target.value && setCustom({ ...custom, from: e.target.value })} className="h-12 w-full rounded-xl border border-border bg-bg px-3 text-base text-ink" /></label>
            <label className="space-y-1 text-sm text-muted">To<input type="date" min={custom.from} max={isoDate()} value={custom.to} onChange={(e) => e.target.value && setCustom({ ...custom, to: e.target.value })} className="h-12 w-full rounded-xl border border-border bg-bg px-3 text-base text-ink" /></label>
          </div>
        )}
        <p className="px-5 text-sm text-muted">{shortDate(from)} – {shortDate(to)}</p>

        {isLoading || !r ? <div className="space-y-3 px-4"><Skeleton className="h-24 w-full rounded-card" /><Skeleton className="h-40 w-full rounded-card" /></div> : (
          <>
            <div className="mx-4 grid grid-cols-3 divide-x divide-border rounded-card border border-border text-center">
              <div className="p-3"><p className="text-xs text-muted">In</p><Amount paise={r.in} tone="in" className="text-base font-bold" /></div>
              <div className="p-3"><p className="text-xs text-muted">Out</p><Amount paise={r.out} tone="out" className="text-base font-bold" /></div>
              <div className="p-3"><p className="text-xs text-muted">Net</p><Amount paise={r.net} tone="auto" className="text-base font-bold" /></div>
            </div>

            {r.byCategory.length > 0 && <Section title="Spent by category"><Bars rows={r.byCategory} total={r.out} /></Section>}
            {r.bySite.length > 0 && <Section title="Spent by site"><Bars rows={r.bySite} total={r.out} /></Section>}
            {r.byPayee.length > 0 && <Section title="Paid to"><Bars rows={r.byPayee} total={r.out} /></Section>}

            {r.contracts.length > 0 && (
              <Section title="Contracts">
                {r.contracts.map((c) => <Row key={c.id} href={`/money/contracts/${c.id}`} title={c.name} subtitle={<>Received <Amount paise={c.received} /> · Spent <Amount paise={c.spent} /></>} trailing={<div><Amount paise={c.left} className="font-semibold" /><p className="text-xs text-muted">left</p></div>} />)}
              </Section>
            )}

            {r.funds.length > 0 && (
              <Section title="Money received and where it went">
                {r.funds.map((f) => (
                  <Row key={f.id} href={`/money/funds/${f.id}`} title={f.name ?? fundTypeLabel(f.type)} subtitle={`${f.contract ?? fundTypeLabel(f.type)} · ${shortDate(f.date)}`}
                    trailing={<div className="w-24"><Amount paise={f.remaining} className="font-semibold" /><div className="mt-1 h-1.5 overflow-hidden rounded-full bg-surface"><div className="h-full bg-brand" style={{ width: `${Math.min(100, f.spentPct)}%` }} /></div></div>} />
                ))}
              </Section>
            )}

            <Section title="Not traced to a fund" action={r.untraced.count > 0 ? <Link href="/money/txns?chip=untraced" className="text-xs font-semibold text-brand">See all</Link> : undefined}>
              {r.untraced.count === 0 ? <Row chevron={false} title="Every expense is traced" trailing={<Badge tone="success">All good</Badge>} /> : (
                <>
                  <Row chevron={false} title={`${r.untraced.count} expense${r.untraced.count === 1 ? "" : "s"}`} trailing={<Amount paise={r.untraced.amount} className="font-semibold" />} />
                  {r.untraced.items.map((i) => <Row key={i.id} chevron={false} title={i.counterpartyName ?? i.category?.name ?? "Expense"} subtitle={shortDate(i.date)} trailing={<Amount paise={i.amount} tone="out" />} />)}
                </>
              )}
            </Section>

            <Section title="Credit purchases to pay" action={r.payables.count > 0 ? <Link href="/money/payables" className="text-xs font-semibold text-brand">Open</Link> : undefined}>
              {r.payables.count === 0 ? <Row chevron={false} title="Nothing to pay" /> : (
                <>
                  <Row chevron={false} title={`${r.payables.count} open${r.payables.overdue ? ` · ${r.payables.overdue} overdue` : ""}`} trailing={<Amount paise={r.payables.outstanding} className="font-semibold" />} />
                  {r.payables.items.map((p) => <Row key={p.id} href={`/money/payables/${p.id}`} title={p.partyName} subtitle={<>{p.ageDays}d {p.overdue && <Badge tone="danger">Overdue</Badge>}</>} trailing={<Amount paise={p.remaining} className="font-semibold" />} />)}
                </>
              )}
            </Section>
          </>
        )}
      </main>
    </>
  );
}
