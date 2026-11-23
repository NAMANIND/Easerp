"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { CalendarCheck, FileText, FilePlus2, Plus } from "lucide-react";
import { useBillingSummary } from "@/features/billing/hooks";
import { AreaTrend, BarTrend, Donut } from "@/features/dashboard/charts";
import { compactINR, rupees } from "@/features/dashboard/format";
import { useDashboardSeries, type RangeKey } from "@/features/dashboard/hooks";
import { KpiCard } from "@/features/dashboard/kpi";
import { openEntry } from "@/features/money/entry-store";
import { useMoneySummary, useTxns } from "@/features/money/hooks";
import { useDue } from "@/features/payroll/hooks";
import { shortDate, dateTime } from "@/shared/dates";
import { useMe } from "@/shared/use-me";
import { cn } from "@/ui/cn";
import { DataTable, PageHeader, Panel, StatCard } from "@/ui/desktop/page";
import { ENTRY_NAME } from "@/ui/mobile/entry-name";
import { Skeleton } from "@/ui/mobile/list";
import { canMakeEntry } from "@/shared/access";
import { Amount } from "@/ui/mobile/money";

const greeting = () => { const h = new Date().getHours(); return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening"; };
const RANGES: { key: RangeKey; label: string; long: string }[] = [
  { key: "7d", label: "7D", long: "last 7 days" }, { key: "30d", label: "30D", long: "last 30 days" },
  { key: "90d", label: "90D", long: "last 90 days" }, { key: "12m", label: "12M", long: "last 12 months" },
];

function RangeTabs({ value, onChange }: { value: RangeKey; onChange: (r: RangeKey) => void }) {
  return (
    <div role="tablist" aria-label="Period" className="inline-flex rounded-lg bg-surface p-1">
      {RANGES.map((r) => (
        <button key={r.key} role="tab" aria-selected={value === r.key} onClick={() => onChange(r.key)}
          className={cn("rounded-md px-3 py-1.5 text-xs font-semibold transition", value === r.key ? "bg-bg shadow-sm" : "text-muted hover:text-ink")}>{r.label}</button>
      ))}
    </div>
  );
}

/** Desktop dashboard: headline numbers with trends, charts for money, sales and payroll, and what needs attention. */
export default function DesktopDashboard() {
  const { data: me, hasModule, can } = useMe();
  const [range, setRange] = useState<RangeKey>("30d");
  const money = useMoneySummary();
  const billing = useBillingSummary();
  const due = useDue();
  const txns = useTxns({});
  const series = useDashboardSeries(range);
  const now = new Date();
  const m = money.data;
  const hasMoney = hasModule("MONEY") && can("money:view"), hasBilling = hasModule("BILLING") && can("billing:view"), hasPayroll = hasModule("PAYROLL") && can("payroll:view");
  const periodLabel = RANGES.find((r) => r.key === range)!.long;
  const s = series.data;

  // Chart rows in rupees.
  const flow = useMemo(() => (s?.money?.series ?? []).map((x) => ({ date: x.date, in: rupees(x.in), out: rupees(x.out), net: rupees(BigInt(x.in) - BigInt(x.out)), balance: rupees(x.balance) })), [s]);
  const sales = useMemo(() => (s?.billing?.series ?? []).map((x) => ({ date: x.date, sales: rupees(x.sales), collected: rupees(x.collected) })), [s]);
  const wages = useMemo(() => (s?.payroll?.series ?? []).map((x) => ({ date: x.date, earned: rupees(x.earned) })), [s]);
  const net = s?.money ? rupees(BigInt(s.money.totals.in) - BigInt(s.money.totals.out)) : 0;
  const netPrev = s?.money ? rupees(BigInt(s.money.previous.in) - BigInt(s.money.previous.out)) : 0;

  const attention: { label: string; value?: string; href: string; tone?: "warn" }[] = [];
  if (m && m.untraced.count > 0) attention.push({ label: `${m.untraced.count} expense${m.untraced.count === 1 ? "" : "s"} not traced to a fund`, value: m.untraced.amount, href: "/money/txns", tone: "warn" });
  if (m && m.payables.overdue > 0) attention.push({ label: `${m.payables.overdue} credit purchase${m.payables.overdue === 1 ? "" : "s"} overdue`, value: m.payables.outstanding, href: "/money/payables", tone: "warn" });
  if (billing.data && BigInt(billing.data.overdue) > 0n) attention.push({ label: "Customers with overdue bills", value: billing.data.overdue, href: "/billing/customers", tone: "warn" });
  if (billing.data && billing.data.unbilledChallans.count > 0) attention.push({ label: `${billing.data.unbilledChallans.count} challan${billing.data.unbilledChallans.count === 1 ? "" : "s"} not billed yet`, value: billing.data.unbilledChallans.total, href: "/billing/bills/new" });
  const waiting = due.data?.workers.filter((w) => BigInt(w.toPayNow) > 0n).length ?? 0;
  if (waiting > 0) attention.push({ label: `${waiting} worker${waiting === 1 ? "" : "s"} waiting to be paid`, value: due.data?.totalToPay, href: "/payroll" });

  return (
    <>
      <PageHeader title={`${greeting()}, ${me?.user.name.split(" ")[0] ?? ""}`}
        description={now.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
        actions={<RangeTabs value={range} onChange={setRange} />} />

      {/* At a glance: where things stand today */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {hasMoney && <StatCard compact label="Cash in hand" loading={money.isLoading} value={m && <Amount paise={m.cash} />} />}
        {hasMoney && <StatCard compact label="In bank" loading={money.isLoading} value={m && <Amount paise={m.bank} />} />}
        {hasBilling && <StatCard compact label="To receive" loading={billing.isLoading} value={billing.data && <Amount paise={billing.data.outstanding} />} hint={billing.data && BigInt(billing.data.overdue) > 0n ? "Some overdue" : undefined} />}
        {hasMoney && <StatCard compact label="To pay suppliers" loading={money.isLoading} value={m && <Amount paise={m.payables.outstanding} />} hint={m && m.payables.overdue > 0 ? `${m.payables.overdue} overdue` : undefined} />}
        {hasPayroll && <StatCard compact label="Workers to pay" loading={due.isLoading} value={due.data && <Amount paise={due.data.totalToPay} />} />}
        {hasMoney && <StatCard compact label="Funds left" loading={money.isLoading} value={m && <Amount paise={m.funds.remaining} />} hint={m ? `${m.funds.active} active` : undefined} />}
      </div>

      {/* Trends for the chosen period */}
      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {hasMoney && <KpiCard label={`Money in · ${periodLabel}`} loading={series.isLoading} value={s?.money && compactINR(rupees(s.money.totals.in))} now={s?.money ? rupees(s.money.totals.in) : undefined} before={s?.money ? rupees(s.money.previous.in) : undefined} goodWhen="up" spark={{ data: flow, key: "in" }} color="var(--chart-1)" />}
        {hasMoney && <KpiCard label={`Money out · ${periodLabel}`} loading={series.isLoading} value={s?.money && compactINR(rupees(s.money.totals.out))} now={s?.money ? rupees(s.money.totals.out) : undefined} before={s?.money ? rupees(s.money.previous.out) : undefined} goodWhen="down" spark={{ data: flow, key: "out" }} color="var(--chart-2)" />}
        {hasMoney && <KpiCard label="Net cash flow" loading={series.isLoading} value={s?.money && <span className={net < 0 ? "text-danger" : "text-success"}>{net < 0 ? "-" : ""}{compactINR(Math.abs(net))}</span>} now={net} before={netPrev} goodWhen="up" spark={{ data: flow, key: "balance" }} color="var(--chart-3)" />}
        {hasBilling && <KpiCard label={`Sales · ${periodLabel}`} loading={series.isLoading} value={s?.billing && compactINR(rupees(s.billing.totals.sales))} now={s?.billing ? rupees(s.billing.totals.sales) : undefined} before={s?.billing ? rupees(s.billing.previous.sales) : undefined} goodWhen="up" spark={{ data: sales, key: "sales" }} color="var(--chart-4)" />}
      </div>

      {hasMoney && (
        <Panel title="Money in and out" className="mt-6" action={<span className="text-xs text-muted">{series.isFetching ? "Updating…" : periodLabel}</span>}>
          <div className="p-5 pt-4">
            {series.isLoading ? <Skeleton className="h-72 w-full" /> : (
              <AreaTrend height="h-72" data={flow} series={[{ key: "in", label: "Money in", color: "var(--chart-1)" }, { key: "out", label: "Money out", color: "var(--chart-2)" }]} />
            )}
          </div>
        </Panel>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        {hasBilling && (
          <Panel title="Sales and collections" className="lg:col-span-2" action={<Link href="/billing/report" className="text-sm font-medium text-brand">Billing report</Link>}>
            <div className="p-5 pt-4">
              {series.isLoading ? <Skeleton className="h-64 w-full" /> : (
                <AreaTrend data={sales} series={[{ key: "sales", label: "Billed", color: "var(--chart-3)" }, { key: "collected", label: "Collected", color: "var(--chart-1)" }]} />
              )}
            </div>
          </Panel>
        )}
        {hasMoney && (
          <Panel title="Where money went" className={hasBilling ? "" : "lg:col-span-3"} action={<Link href="/money/report" className="text-sm font-medium text-brand">Report</Link>}>
            <div className="p-5">
              {series.isLoading ? <Skeleton className="h-64 w-full" /> : <Donut centerLabel={`spent · ${RANGES.find((r) => r.key === range)!.label}`} items={(s?.money?.byCategory ?? []).filter((c) => BigInt(c.amount) > 0n).map((c) => ({ name: c.name, value: rupees(c.amount) }))} />}
            </div>
          </Panel>
        )}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        {hasMoney && (
          <Panel title="Cash and bank balance">
            <div className="p-5 pt-4">{series.isLoading ? <Skeleton className="h-56 w-full" /> : <AreaTrend height="h-56" legend={false} data={flow} series={[{ key: "balance", label: "Balance", color: "var(--chart-5)" }]} />}</div>
          </Panel>
        )}
        {hasPayroll && (
          <Panel title="Wages earned" action={<Link href="/payroll/summary" className="text-sm font-medium text-brand">Summary</Link>}>
            <div className="p-5 pt-4">
              {series.isLoading ? <Skeleton className="h-56 w-full" /> : (
                <>
                  <BarTrend data={wages} series={[{ key: "earned", label: "Earned", color: "var(--chart-4)" }]} />
                  {!!s?.payroll?.bySite.length && (
                    <p className="mt-3 text-xs text-muted">By site: {s.payroll.bySite.map((x) => `${x.name} ${compactINR(rupees(x.amount))}`).join(" · ")}</p>
                  )}
                </>
              )}
            </div>
          </Panel>
        )}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        {hasMoney && (
          <Panel title="Latest transactions" className="lg:col-span-2" action={<Link href="/money/txns" className="text-sm font-medium text-brand">View all</Link>}>
            <DataTable rows={txns.data?.slice(0, 8)} loading={txns.isLoading} empty="No transactions yet."
              columns={[
                { key: "date", header: "Date", cell: (t) => <span className="text-muted">{dateTime(t.date, t.createdAt)}</span> },
                { key: "what", header: "Details", cell: (t) => <div><p className={t.voidedAt ? "font-medium text-muted line-through" : "font-medium"}>{t.counterpartyName ?? t.category?.name ?? (t.direction === "IN" ? "Money in" : t.direction === "OUT" ? "Money out" : "Transfer")}</p><p className="text-xs text-muted">{[t.category?.name, t.account.name].filter(Boolean).join(" · ")}</p></div> },
                { key: "amount", header: "Amount", align: "right", cell: (t) => <Amount paise={t.amount} tone={t.direction === "IN" ? "in" : t.direction === "OUT" ? "out" : "none"} className="font-semibold" /> },
              ]} />
          </Panel>
        )}

        <div className={cn("space-y-6", !hasMoney && "lg:col-span-3")}>
          <Panel title="Needs attention">
            {(money.isLoading || billing.isLoading) && <div className="p-5"><Skeleton className="h-16 w-full" /></div>}
            <ul className="divide-y divide-border">
              {attention.map((a) => (
                <li key={a.label}><Link href={a.href} className="flex items-center justify-between gap-3 px-5 py-3 text-sm transition hover:bg-surface/60">
                  <span className={a.tone === "warn" ? "text-warning" : ""}>{a.label}</span>{a.value && <Amount paise={a.value} className="shrink-0 font-semibold" />}
                </Link></li>
              ))}
              {attention.length === 0 && !money.isLoading && !billing.isLoading && <li className="px-5 py-8 text-center text-sm text-muted">Nothing needs attention.</li>}
            </ul>
          </Panel>

          <Panel title="Quick actions">
            <div className="grid grid-cols-2 gap-2 p-4">
              {hasPayroll && can("payroll:attendance") && <Link href="/payroll/attendance" className="flex items-center gap-2 rounded-lg border border-border p-3 text-sm font-medium hover:bg-surface"><CalendarCheck size={16} className="text-brand" />Mark attendance</Link>}
              {hasBilling && can("billing:bill") && <Link href="/billing/bills/new" className="flex items-center gap-2 rounded-lg border border-border p-3 text-sm font-medium hover:bg-surface"><FileText size={16} className="text-brand" />Make bill</Link>}
              {hasBilling && can("billing:challan") && <Link href="/billing/challans/new" className="flex items-center gap-2 rounded-lg border border-border p-3 text-sm font-medium hover:bg-surface"><FilePlus2 size={16} className="text-brand" />Add challan</Link>}
              {canMakeEntry(can) && <button onClick={() => openEntry()} className="flex items-center gap-2 rounded-lg border border-border p-3 text-left text-sm font-medium hover:bg-surface"><Plus size={16} className="text-brand" />{ENTRY_NAME}</button>}
            </div>
          </Panel>
        </div>
      </div>
    </>
  );
}
