"use client";
import { AttendanceGlance } from "@/features/payroll/attendance-glance";
import Link from "next/link";
import { useMemo, useState } from "react";
import { ChevronRight } from "lucide-react";
import { useBillingSummary } from "@/features/billing/hooks";
import { useMoneySummary } from "@/features/money/hooks";
import { useDue } from "@/features/payroll/hooks";
import { useMe } from "@/shared/use-me";
import { cn } from "@/ui/cn";
import { Skeleton } from "@/ui/mobile/list";
import { Amount } from "@/ui/mobile/money";
import { buildAttention } from "./attention";
import { AreaTrend, BarTrend, Delta, Donut } from "./charts";
import { compactINR, rupees } from "./format";
import { useDashboardSeries, type RangeKey } from "./hooks";

/** What each part of the dashboard may show: the firm has the module and the role can view it. */
function useParts() {
  const { hasModule, can } = useMe();
  return {
    money: hasModule("MONEY") && can("money:view"),
    billing: hasModule("BILLING") && can("billing:view"),
    payroll: hasModule("PAYROLL") && can("payroll:view"),
  };
}

function Stat({ label, hint, loading, children, href }: { label: string; hint?: string; loading?: boolean; children?: React.ReactNode; href?: string }) {
  const body = (
    <div className="h-full rounded-card border border-border bg-bg p-3.5">
      <p className="text-xs text-muted">{label}</p>
      {loading ? <Skeleton className="mt-2 h-6 w-20" /> : <p className="mt-1 truncate text-xl font-bold tabular-nums">{children}</p>}
      {hint && !loading && <p className="mt-0.5 truncate text-xs text-warning">{hint}</p>}
    </div>
  );
  return href ? <Link href={href} className="block transition active:scale-[0.98]">{body}</Link> : body;
}

function ChartCard({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="rounded-card border border-border bg-bg p-4">
      <div className="mb-3 flex items-center justify-between gap-3"><h2 className="text-sm font-semibold">{title}</h2>{action}</div>
      {children}
    </section>
  );
}

/** The headline numbers, in the order a business owner asks about them. */
function Numbers({ all }: { all: boolean }) {
  const parts = useParts();
  const money = useMoneySummary();
  const billing = useBillingSummary();
  const due = useDue();
  const m = money.data;
  return (
    <div className="grid grid-cols-2 gap-3">
      {parts.money && <Stat label="Cash in hand" loading={money.isLoading}>{m && <Amount paise={m.cash} />}</Stat>}
      {parts.billing && <Stat label="To receive" loading={billing.isLoading} hint={billing.data && BigInt(billing.data.overdue) > 0n ? "Some overdue" : undefined}>{billing.data && <Amount paise={billing.data.outstanding} />}</Stat>}
      {parts.money && <Stat label="Funds left" loading={money.isLoading}>{m && <Amount paise={m.funds.remaining} />}</Stat>}
      {parts.payroll && <Stat label="Workers to pay" loading={due.isLoading}>{due.data && <Amount paise={due.data.totalToPay} />}</Stat>}
      {all && parts.money && <Stat label="In bank" loading={money.isLoading}>{m && <Amount paise={m.bank} />}</Stat>}
      {all && parts.money && <Stat label="To pay suppliers" loading={money.isLoading} hint={m && m.payables.overdue > 0 ? `${m.payables.overdue} overdue` : undefined}>{m && <Amount paise={m.payables.outstanding} />}</Stat>}
    </div>
  );
}

/** Home: the headline numbers and one chart, with a way into the full dashboard. */
export function HomeDashboard() {
  const parts = useParts();
  const series = useDashboardSeries("30d");
  const s = series.data;
  const flow = useMemo(() => (s?.money?.series ?? []).map((x) => ({ date: x.date, in: rupees(x.in), out: rupees(x.out) })), [s]);
  const sales = useMemo(() => (s?.billing?.series ?? []).map((x) => ({ date: x.date, sales: rupees(x.sales), collected: rupees(x.collected) })), [s]);
  if (!parts.money && !parts.billing && !parts.payroll) return null;
  return (
    <section className="space-y-3" aria-label="Dashboard">
      <div className="flex items-center justify-between px-1 pt-2">
        <h2 className="text-lg font-bold">Dashboard</h2>
        <Link href="/dashboard" className="inline-flex items-center gap-0.5 text-sm font-semibold text-brand">View more<ChevronRight size={16} /></Link>
      </div>
      <Numbers all={false} />
      {parts.money ? (
        <ChartCard title="Money in and out · last 30 days">
          {series.isLoading ? <Skeleton className="h-44 w-full" /> : <AreaTrend height="h-44" data={flow} series={[{ key: "in", label: "In", color: "var(--chart-1)" }, { key: "out", label: "Out", color: "var(--chart-2)" }]} />}
        </ChartCard>
      ) : parts.billing ? (
        <ChartCard title="Sales and collected · last 30 days">
          {series.isLoading ? <Skeleton className="h-44 w-full" /> : <AreaTrend height="h-44" data={sales} series={[{ key: "sales", label: "Billed", color: "var(--chart-3)" }, { key: "collected", label: "Collected", color: "var(--chart-1)" }]} />}
        </ChartCard>
      ) : null}
      <Link href="/dashboard" className="block rounded-xl bg-brand-soft py-3 text-center text-sm font-semibold text-brand transition active:scale-[0.99]">See all numbers and charts</Link>
    </section>
  );
}

function Trend({ label, now, before, goodWhen, loading }: { label: string; now?: number; before?: number; goodWhen: "up" | "down"; loading?: boolean }) {
  return (
    <div className="rounded-card border border-border bg-bg p-3.5">
      <p className="text-xs text-muted">{label}</p>
      {loading || now === undefined ? <Skeleton className="mt-2 h-6 w-20" /> : <p className="mt-1 truncate text-xl font-bold tabular-nums">{compactINR(now)}</p>}
      <div className="mt-1 min-h-5">{now !== undefined && before !== undefined && <Delta now={now} before={before} goodWhen={goodWhen} />}</div>
    </div>
  );
}

const RANGES: { key: RangeKey; label: string; long: string }[] = [
  { key: "7d", label: "7 days", long: "last 7 days" }, { key: "30d", label: "30 days", long: "last 30 days" },
  { key: "90d", label: "90 days", long: "last 90 days" }, { key: "12m", label: "12 months", long: "last 12 months" },
];

/** The full dashboard: every number and chart, stacked for a phone. */
export function FullDashboard() {
  const parts = useParts();
  const [range, setRange] = useState<RangeKey>("30d");
  const money = useMoneySummary();
  const billing = useBillingSummary();
  const due = useDue();
  const series = useDashboardSeries(range);
  const s = series.data;
  const long = RANGES.find((r) => r.key === range)!.long;
  const flow = useMemo(() => (s?.money?.series ?? []).map((x) => ({ date: x.date, in: rupees(x.in), out: rupees(x.out), balance: rupees(x.balance) })), [s]);
  const sales = useMemo(() => (s?.billing?.series ?? []).map((x) => ({ date: x.date, sales: rupees(x.sales), collected: rupees(x.collected) })), [s]);
  const wages = useMemo(() => (s?.payroll?.series ?? []).map((x) => ({ date: x.date, earned: rupees(x.earned) })), [s]);
  const attention = buildAttention(money.data, billing.data, due.data);
  const net = s?.money ? rupees(BigInt(s.money.totals.in) - BigInt(s.money.totals.out)) : 0;
  return (
    <div className="space-y-5 px-4 pb-8">
      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4" role="tablist" aria-label="Period">
        {RANGES.map((r) => (
          <button key={r.key} role="tab" aria-selected={range === r.key} onClick={() => setRange(r.key)}
            className={cn("h-9 shrink-0 rounded-full border px-4 text-sm font-medium transition", range === r.key ? "border-brand bg-brand-soft text-brand" : "border-border text-muted")}>{r.label}</button>
        ))}
      </div>

      <div className="space-y-2"><h2 className="px-1 text-xs font-semibold uppercase tracking-wide text-muted">Where things stand</h2><Numbers all /></div>

      <AttendanceGlance markHref="/payroll/mark" sheetHref="/payroll/sheet" />

      {attention.length > 0 && (
        <section className="space-y-2">
          <h2 className="px-1 text-xs font-semibold uppercase tracking-wide text-muted">Needs attention</h2>
          <div className="divide-y divide-border overflow-hidden rounded-card border border-border bg-bg">
            {attention.map((a) => (
              <Link key={a.label} href={a.href} className="flex min-h-14 items-center justify-between gap-3 px-4 py-3 text-sm transition active:bg-surface">
                <span className={cn("min-w-0", a.tone === "warn" && "text-warning")}>{a.label}</span>
                {a.value && <Amount paise={a.value} className="shrink-0 font-semibold" />}
              </Link>
            ))}
          </div>
        </section>
      )}

      {(parts.money || parts.billing) && (
        <div className="space-y-2">
          <h2 className="px-1 text-xs font-semibold uppercase tracking-wide text-muted">Compared with the period before</h2>
          <div className="grid grid-cols-2 gap-3">
            {parts.money && <Trend loading={series.isLoading} label={`Money in · ${long}`} now={s?.money ? rupees(s.money.totals.in) : undefined} before={s?.money ? rupees(s.money.previous.in) : undefined} goodWhen="up" />}
            {parts.money && <Trend loading={series.isLoading} label={`Money out · ${long}`} now={s?.money ? rupees(s.money.totals.out) : undefined} before={s?.money ? rupees(s.money.previous.out) : undefined} goodWhen="down" />}
            {parts.money && <Trend loading={series.isLoading} label="Net cash flow" now={s?.money ? net : undefined} before={s?.money ? rupees(BigInt(s.money.previous.in) - BigInt(s.money.previous.out)) : undefined} goodWhen="up" />}
            {parts.billing && <Trend loading={series.isLoading} label={`Sales · ${long}`} now={s?.billing ? rupees(s.billing.totals.sales) : undefined} before={s?.billing ? rupees(s.billing.previous.sales) : undefined} goodWhen="up" />}
          </div>
        </div>
      )}

      {parts.money && (
        <ChartCard title="Money in and out" action={<Link href="/money/report" className="text-xs font-semibold text-brand">Report</Link>}>
          {series.isLoading ? <Skeleton className="h-48 w-full" /> : <AreaTrend height="h-48" data={flow} series={[{ key: "in", label: "Money in", color: "var(--chart-1)" }, { key: "out", label: "Money out", color: "var(--chart-2)" }]} />}
        </ChartCard>
      )}
      {parts.billing && (
        <ChartCard title="Sales and collections" action={<Link href="/billing/report" className="text-xs font-semibold text-brand">Report</Link>}>
          {series.isLoading ? <Skeleton className="h-48 w-full" /> : <AreaTrend height="h-48" data={sales} series={[{ key: "sales", label: "Billed", color: "var(--chart-3)" }, { key: "collected", label: "Collected", color: "var(--chart-1)" }]} />}
        </ChartCard>
      )}
      {parts.money && (
        <ChartCard title="Where money went">
          {series.isLoading ? <Skeleton className="h-48 w-full" /> : <Donut centerLabel="spent" items={(s?.money?.byCategory ?? []).filter((c) => BigInt(c.amount) > 0n).map((c) => ({ name: c.name, value: rupees(c.amount) }))} />}
        </ChartCard>
      )}
      {parts.money && (
        <ChartCard title="Cash and bank balance">
          {series.isLoading ? <Skeleton className="h-40 w-full" /> : <AreaTrend height="h-40" legend={false} data={flow} series={[{ key: "balance", label: "Balance", color: "var(--chart-5)" }]} />}
        </ChartCard>
      )}
      {parts.payroll && (
        <ChartCard title="Wages earned" action={<Link href="/payroll/summary" className="text-xs font-semibold text-brand">Summary</Link>}>
          {series.isLoading ? <Skeleton className="h-40 w-full" /> : (
            <>
              <BarTrend height="h-40" data={wages} series={[{ key: "earned", label: "Earned", color: "var(--chart-4)" }]} />
              {!!s?.payroll?.bySite.length && <p className="mt-3 text-xs text-muted">By site: {s.payroll.bySite.map((x) => `${x.name} ${compactINR(rupees(x.amount))}`).join(" · ")}</p>}
            </>
          )}
        </ChartCard>
      )}
    </div>
  );
}
