"use client";
import { CalendarDays } from "lucide-react";
import { DateRange } from "@/ui/primitives/date-field";
import { useState } from "react";
import { useBillingReport } from "@/features/billing/hooks";
import { addDays, isoDate } from "@/shared/dates";
import { ReportActions } from "@/features/export/report-actions";
import { AppBar } from "@/ui/mobile/app-bar";
import { ListSkeleton, Row, Section } from "@/ui/mobile/list";
import { Amount } from "@/ui/mobile/money";
import { Chip } from "@/ui/primitives/chip";

function range(kind: string): [string, string] {
  const now = new Date();
  const today = isoDate(now);
  const first = (y: number, m: number) => isoDate(new Date(y, m, 1));
  if (kind === "last") return [first(now.getFullYear(), now.getMonth() - 1), isoDate(new Date(now.getFullYear(), now.getMonth(), 0))];
  if (kind === "30") return [addDays(today, -29), today];
  if (kind === "year") return [first(now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1, 3), today]; // financial year from 1 April
  return [first(now.getFullYear(), now.getMonth()), today];
}
const PERIODS = [["month", "This month"], ["last", "Last month"], ["30", "Last 30 days"], ["year", "This year"]] as const;

/** Billing report: sales, GST, collected, outstanding, ageing, by customer, top items. */
export default function BillingReportPage() {
  const [kind, setKind] = useState<string>("month");
  const [custom, setCustom] = useState({ from: isoDate(), to: isoDate() });
  const [from, to] = kind === "custom" ? [custom.from, custom.to] : range(kind);
  const { data: r, isLoading } = useBillingReport(from, to);
  return (
    <>
      <AppBar back title="Billing report" />
      <main className="space-y-6 pb-8">
        <div className="no-scrollbar flex gap-2 overflow-x-auto px-4">{PERIODS.map(([v, l]) => <Chip key={v} active={kind === v} onClick={() => setKind(v)}>{l}</Chip>)}<Chip active={kind === "custom"} onClick={() => setKind("custom")}><CalendarDays size={14} className="mr-1.5 inline" />Custom</Chip></div>
        {kind === "custom" && <div className="mx-4"><DateRange from={custom.from} to={custom.to} max={isoDate()} onChange={setCustom} /></div>}
        <ReportActions type="billing" from={from} to={to} />
        {isLoading || !r ? <ListSkeleton rows={4} /> : (
          <>
            <div className="mx-4 grid grid-cols-2 gap-3">
              <div className="rounded-card bg-brand p-4 text-brand-ink"><p className="text-xs opacity-80">Sales ({r.sales.bills} bills)</p><Amount paise={r.sales.total} className="text-2xl font-bold" /></div>
              <div className="rounded-card bg-brand-soft p-4 text-brand"><p className="text-xs opacity-80">Collected</p><Amount paise={r.collected.total} className="text-2xl font-bold" /></div>
              <div className="rounded-card border border-border p-4"><p className="text-xs text-muted">To receive</p><Amount paise={r.outstanding} className="text-xl font-bold" /></div>
              <div className="rounded-card border border-border p-4"><p className="text-xs text-muted">Overdue</p><Amount paise={r.overdue} className="text-xl font-bold text-danger" /></div>
            </div>
            <Section title="Sales and GST">
              <Row chevron={false} title="Taxable value" trailing={<Amount paise={r.sales.taxable} className="font-semibold" />} />
              <Row chevron={false} title="CGST" trailing={<Amount paise={r.gst.cgst} />} />
              <Row chevron={false} title="SGST" trailing={<Amount paise={r.gst.sgst} />} />
              <Row chevron={false} title="IGST" trailing={<Amount paise={r.gst.igst} />} />
              <Row chevron={false} title={<span className="font-semibold">Total GST charged</span>} trailing={<Amount paise={r.sales.gst} className="font-bold" />} />
            </Section>
            <Section title="Ageing of dues">
              <Row chevron={false} title="Not yet due" trailing={<Amount paise={r.aging.notDue} />} />
              <Row chevron={false} title="1–15 days late" trailing={<Amount paise={r.aging.d1to15} />} />
              <Row chevron={false} title="16–30 days late" trailing={<Amount paise={r.aging.d16to30} />} />
              <Row chevron={false} title="Over 30 days late" trailing={<Amount paise={r.aging.d30plus} />} />
            </Section>
            {r.byCustomer.length > 0 && (
              <Section title="Sales by customer">
                {r.byCustomer.map((c) => <Row key={c.customerId} href={`/billing/customers/${c.customerId}`} title={c.name} subtitle={`${c.bills} bill${c.bills === 1 ? "" : "s"}`} trailing={<Amount paise={c.total} className="font-semibold" />} />)}
              </Section>
            )}
            {r.topItems.length > 0 && (
              <Section title="Top items">
                {r.topItems.map((i) => <Row key={i.name} chevron={false} title={i.name} subtitle={`${Number(i.qty.toFixed(3))} sold`} trailing={<Amount paise={i.amount} className="font-semibold" />} />)}
              </Section>
            )}
          </>
        )}
      </main>
    </>
  );
}
