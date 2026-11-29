"use client";
import { CalendarDays } from "lucide-react";
import { DateRange } from "@/ui/primitives/date-field";
import Link from "next/link";
import { useState } from "react";
import { Printer } from "lucide-react";
import { periodRange, type PeriodKind } from "@/features/payroll/calendar";
import { usePayrollSummary } from "@/features/payroll/hooks";
import { useSettings } from "@/features/settings/hooks";
import { isoDate, shortDate } from "@/shared/dates";
import { ReportActions } from "@/features/export/report-actions";
import { AppBar } from "@/ui/mobile/app-bar";
import { EmptyState, ListSkeleton, Row, Section } from "@/ui/mobile/list";
import { Amount } from "@/ui/mobile/money";
import { Chip } from "@/ui/primitives/chip";

const PERIODS: [PeriodKind, string][] = [["this_week", "This week"], ["last_week", "Last week"], ["this_month", "This month"], ["last_month", "Last month"]];
const PRINT_CSS = `@media print { header, nav, [aria-live], .no-print { display: none !important } body { background: #fff } }`;

/** Payroll summary for a period: totals, cost per site and a row per worker. */
export default function PayrollSummary() {
  const { data: settings } = useSettings();
  const [kind, setKind] = useState<PeriodKind | "custom">("this_week");
  const [custom, setCustom] = useState({ from: isoDate(), to: isoDate() });
  const { from, to } = kind === "custom" ? custom : periodRange(kind, isoDate(), settings?.weekEndDay ?? 6);
  const { data, isLoading } = usePayrollSummary(from, to);
  const cards: [string, string][] = data ? [["Earned", data.totals.earned], ["Bonus", data.totals.bonus], ["Advances", data.totals.advances], ["Paid", data.totals.paid]] : [];
  return (
    <>
      <style>{PRINT_CSS}</style>
      <AppBar back title="Payroll summary" action={<button onClick={() => window.print()} aria-label="Print" className="no-print grid size-11 place-items-center rounded-full text-brand active:bg-surface"><Printer size={20} /></button>} />
      <main className="space-y-5 pb-8">
        <div className="no-print no-scrollbar flex gap-2 overflow-x-auto px-4">{PERIODS.map(([v, l]) => <Chip key={v} active={kind === v} onClick={() => setKind(v)}>{l}</Chip>)}<Chip active={kind === "custom"} onClick={() => setKind("custom")}><CalendarDays size={14} className="mr-1.5 inline" />Custom</Chip></div>
        {kind === "custom" && <div className="no-print mx-4"><DateRange from={custom.from} to={custom.to} max={isoDate()} onChange={setCustom} /></div>}
        <p className="px-5 text-sm text-muted">{shortDate(from)} – {shortDate(to)}</p>
        <div className="no-print"><ReportActions type="payroll" from={from} to={to} /></div>
        {isLoading || !data ? <ListSkeleton /> : (
          <>
            <div className="mx-4 grid grid-cols-2 gap-3">
              {cards.map(([l, v]) => <div key={l} className="rounded-card border border-border p-4"><p className="text-xs font-medium text-muted">{l}</p><Amount paise={v} className="text-xl font-bold" /></div>)}
            </div>
            {data.costPerSite.length > 0 && (
              <Section title="Cost per site">{data.costPerSite.map((c) => <Row key={c.siteId} chevron={false} title={c.siteName} trailing={<Amount paise={c.amount} className="font-semibold" />} />)}</Section>
            )}
            {data.workers.length === 0 ? <EmptyState title="Nothing in this period" hint="No days were marked and no money moved." /> : (
              <Section title="By worker">
                {data.workers.map((w) => (
                  <Row key={w.workerId} href={`/payroll/workers/${w.workerId}`} title={w.name}
                    subtitle={<>{w.days} day{w.days === 1 ? "" : "s"} · earned <Amount paise={w.earned} />{BigInt(w.advances) > 0n && <> · adv <Amount paise={w.advances} /></>}</>}
                    trailing={<div><Amount paise={w.paid} className="font-semibold" /><p className="text-xs text-muted">paid · bal <Amount paise={w.balance} /></p></div>} />
                ))}
              </Section>
            )}
          </>
        )}
        <Link href="/settings/payroll" className="no-print block px-5 text-sm font-semibold text-brand">Payroll rules (pay week, overtime)</Link>
      </main>
    </>
  );
}
