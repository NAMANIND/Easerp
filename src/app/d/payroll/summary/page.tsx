"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Printer } from "lucide-react";
import { periodRange, type PeriodKind } from "@/features/payroll/calendar";
import { usePayrollSummary } from "@/features/payroll/hooks";
import { useSettings } from "@/features/settings/hooks";
import { isoDate, shortDate } from "@/shared/dates";
import { Amount } from "@/ui/mobile/money";
import { Button } from "@/ui/primitives/button";
import { DInput } from "@/ui/desktop/controls";
import { DataTable, PageHeader, Panel, StatCard } from "@/ui/desktop/page";
import { FilterPill, InitialAvatar } from "@/ui/desktop/payroll-bits";

const PERIODS: [PeriodKind | "custom", string][] = [["this_week", "This week"], ["last_week", "Last week"], ["this_month", "This month"], ["last_month", "Last month"], ["custom", "Custom"]];
const PRINT_CSS = `@media print { aside, header, nav, [aria-live], .no-print { display: none !important } body { background: #fff } }`;

/** Payroll summary for a period: totals, cost per site and a row per worker. */
export default function PayrollSummary() {
  const router = useRouter();
  const { data: settings } = useSettings();
  const [kind, setKind] = useState<PeriodKind | "custom">("this_week");
  const today = isoDate();
  const [cFrom, setCFrom] = useState(today.slice(0, 8) + "01");
  const [cTo, setCTo] = useState(today);
  const range = kind === "custom" ? { from: cFrom, to: cTo } : periodRange(kind, today, settings?.weekEndDay ?? 6);
  const { data, isLoading } = usePayrollSummary(range.from, range.to);
  const maxSite = Math.max(1, ...(data?.costPerSite.map((c) => Number(c.amount)) ?? [1]));

  return (
    <>
      <style>{PRINT_CSS}</style>
      <PageHeader title="Payroll summary" description={`${shortDate(range.from)} to ${shortDate(range.to)}`} actions={<Button size="sm" variant="outline" className="no-print" onClick={() => window.print()}><Printer size={16} />Print</Button>} />
      <div className="no-print mb-5 flex flex-wrap items-center gap-2">
        {PERIODS.map(([v, l]) => <FilterPill key={v} active={kind === v} onClick={() => setKind(v)}>{l}</FilterPill>)}
        {kind === "custom" && <><DInput type="date" value={cFrom} max={cTo} onChange={(e) => e.target.value && setCFrom(e.target.value)} className="h-8 w-36" aria-label="From" /><span className="text-muted">to</span><DInput type="date" value={cTo} min={cFrom} max={today} onChange={(e) => e.target.value && setCTo(e.target.value)} className="h-8 w-36" aria-label="To" /></>}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Earned" loading={isLoading} value={data && <Amount paise={data.totals.earned} />} />
        <StatCard label="Bonus" loading={isLoading} value={data && <Amount paise={data.totals.bonus} />} />
        <StatCard label="Advances given" loading={isLoading} value={data && <Amount paise={data.totals.advances} />} />
        <StatCard label="Paid out" loading={isLoading} value={data && <Amount paise={data.totals.paid} />} />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Panel title="Cost per site">
          <div className="space-y-4 p-5">
            {data?.costPerSite.map((c) => (
              <div key={c.siteId}><div className="mb-1 flex justify-between text-sm"><span>{c.siteName}</span><Amount paise={c.amount} className="font-medium" /></div>
                <div className="h-2 overflow-hidden rounded-full bg-surface"><div className="h-full rounded-full bg-brand" style={{ width: `${(Number(c.amount) / maxSite) * 100}%` }} /></div></div>
            ))}
            {data && data.costPerSite.length === 0 && <p className="text-sm text-muted">Nothing in this period.</p>}
            {isLoading && <p className="text-sm text-muted">Loading…</p>}
          </div>
        </Panel>
        <Panel title="By worker" className="xl:col-span-2">
          <DataTable rows={data?.workers.map((w) => ({ ...w, id: w.workerId }))} loading={isLoading} empty="No days were marked and no money moved in this period." onRowClick={(w) => router.push(`/payroll/workers/${w.workerId}`)}
            columns={[
              { key: "name", header: "Worker", cell: (w) => <div className="flex items-center gap-3"><InitialAvatar name={w.name} /><span className="font-medium">{w.name}</span></div> },
              { key: "days", header: "Days", align: "right", cell: (w) => <span className="tabular-nums">{w.days}</span> },
              { key: "earned", header: "Earned", align: "right", cell: (w) => <Amount paise={w.earned} /> },
              { key: "bonus", header: "Bonus", align: "right", cell: (w) => BigInt(w.bonus) > 0n ? <Amount paise={w.bonus} /> : <span className="text-muted">—</span> },
              { key: "adv", header: "Advances", align: "right", cell: (w) => BigInt(w.advances) > 0n ? <Amount paise={w.advances} /> : <span className="text-muted">—</span> },
              { key: "paid", header: "Paid", align: "right", cell: (w) => <Amount paise={w.paid} className="font-semibold" /> },
              { key: "bal", header: "Balance", align: "right", cell: (w) => <Amount paise={w.balance} tone={BigInt(w.balance) < 0n ? "auto" : "none"} className="text-muted" /> },
            ]} />
        </Panel>
      </div>
    </>
  );
}
