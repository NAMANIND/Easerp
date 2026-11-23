"use client";
import Link from "next/link";
import { useState } from "react";
import { Printer } from "lucide-react";
import { useMoneyReport } from "@/features/money/hooks";
import { monthBounds } from "@/features/money/period";
import { fundTypeLabel, type RankRow } from "@/features/money/types";
import { shortDate, dateTime } from "@/shared/dates";
import { Amount } from "@/ui/mobile/money";
import { Button } from "@/ui/primitives/button";
import { PrintStyles } from "@/ui/desktop/money-print";
import { PeriodPicker, type Range } from "@/ui/desktop/money-period";
import { DataTable, PageHeader, Panel, StatCard } from "@/ui/desktop/page";

function Ranking({ title, rows }: { title: string; rows: RankRow[] | undefined }) {
  const max = Math.max(1, ...(rows?.map((r) => Number(r.amount)) ?? [1]));
  return (
    <Panel title={title}>
      <div className="space-y-3.5 p-5">
        {rows?.slice(0, 8).map((r) => (
          <div key={r.key ?? r.name}><div className="mb-1 flex justify-between gap-3 text-sm"><span className="truncate">{r.name}</span><Amount paise={r.amount} className="shrink-0 font-medium" /></div><div className="h-2 overflow-hidden rounded-full bg-surface"><div className="h-full rounded-full bg-brand" style={{ width: `${(Number(r.amount) / max) * 100}%` }} /></div></div>
        ))}
        {rows && rows.length === 0 && <p className="text-sm text-muted">Nothing in this period.</p>}
      </div>
    </Panel>
  );
}

export default function MoneyReportPage() {
  const [range, setRange] = useState<Range | null>(monthBounds(0));
  const r = range ?? monthBounds(0);
  const { data: d, isLoading } = useMoneyReport(r.from, r.to);
  return (
    <>
      <PrintStyles />
      <PageHeader title="Money report" description={d ? `${shortDate(d.period.from)} to ${shortDate(d.period.to)}` : undefined}
        actions={<Button size="sm" variant="outline" className="no-print" onClick={() => window.print()}><Printer size={14} />Print</Button>} />
      <div className="no-print mb-6"><PeriodPicker value={range} onChange={setRange} /></div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Money in" loading={isLoading} value={d && <Amount paise={d.in} tone="in" />} hint={d ? `${d.counts.in} entries` : undefined} />
        <StatCard label="Money out" loading={isLoading} value={d && <Amount paise={d.out} tone="out" />} hint={d ? `${d.counts.out} entries` : undefined} />
        <StatCard label="Net" loading={isLoading} value={d && <Amount paise={d.net} tone="auto" />} />
        <StatCard label="Traced to funds" loading={isLoading} value={d && <Amount paise={d.traced} />} hint={d && d.untraced.count ? `${d.untraced.count} not traced` : "Everything traced"} />
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Ranking title="Spent by category" rows={d?.byCategory} />
        <Ranking title="Spent by site" rows={d?.bySite} />
        <Ranking title="Paid to" rows={d?.byPayee} />
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Panel title="Contracts">
          <DataTable rows={d?.contracts} loading={isLoading} empty="No contracts."
            columns={[{ key: "n", header: "Contract", cell: (c) => <Link href={`/money/contracts/${c.id}`} className="font-medium text-brand">{c.name}</Link> }, { key: "r", header: "Received", align: "right", cell: (c) => <Amount paise={c.received} /> }, { key: "s", header: "Spent", align: "right", cell: (c) => <Amount paise={c.spent} className="text-muted" /> }, { key: "l", header: "Left", align: "right", cell: (c) => <Amount paise={c.left} className="font-semibold" /> }]} />
        </Panel>
        <Panel title="Funds and where they went">
          <DataTable rows={d?.funds} loading={isLoading} empty="No funds."
            columns={[{ key: "n", header: "Fund", cell: (f) => <Link href={`/money/funds/${f.id}`} className="font-medium text-brand">{f.name ?? fundTypeLabel(f.type)}</Link> }, { key: "r", header: "Received", align: "right", cell: (f) => <Amount paise={f.amount} /> }, { key: "s", header: "Spent", align: "right", cell: (f) => <Amount paise={f.spent} className="text-muted" /> }, { key: "l", header: "Left", align: "right", cell: (f) => <Amount paise={f.remaining} className="font-semibold" /> }]} />
        </Panel>
        <Panel title={`Not traced to a fund${d ? ` (${d.untraced.count})` : ""}`} action={<Link href="/money/txns?chip=untraced" className="no-print text-sm font-medium text-brand">Open in Transactions</Link>}>
          <DataTable rows={d?.untraced.items} loading={isLoading} empty="Every expense in this period is traced."
            columns={[{ key: "d", header: "Date", cell: (e) => <span className="text-muted">{dateTime(e.date, e.createdAt)}</span> }, { key: "w", header: "Spent on", cell: (e) => <span className="font-medium">{e.counterpartyName ?? e.category?.name ?? "Expense"}</span> }, { key: "a", header: "Amount", align: "right", cell: (e) => <Amount paise={e.amount} tone="out" className="font-semibold" /> }]} />
        </Panel>
        <Panel title={`Credit purchases to pay${d ? ` (${d.payables.count})` : ""}`} action={<Link href="/money/payables" className="no-print text-sm font-medium text-brand">Open To pay</Link>}>
          <DataTable rows={d?.payables.items} loading={isLoading} empty="Nothing to pay."
            columns={[{ key: "p", header: "Bought from", cell: (p) => <span className="font-medium">{p.partyName}</span> }, { key: "g", header: "Age", cell: (p) => <span className={p.overdue ? "font-medium text-danger" : "text-muted"}>{p.ageDays}d{p.overdue ? " · overdue" : ""}</span> }, { key: "r", header: "Still to pay", align: "right", cell: (p) => <Amount paise={p.remaining} className="font-semibold" /> }]} />
        </Panel>
      </div>
    </>
  );
}
