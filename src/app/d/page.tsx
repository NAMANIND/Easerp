"use client";
import Link from "next/link";
import { CalendarCheck, FileText, FilePlus2, Plus } from "lucide-react";
import { useBillingSummary } from "@/features/billing/hooks";
import { openEntry } from "@/features/money/entry-store";
import { useMoneyReport, useMoneySummary, useTxns } from "@/features/money/hooks";
import { useDue } from "@/features/payroll/hooks";
import { isoDate, shortDate } from "@/shared/dates";
import { useMe } from "@/shared/use-me";
import { Amount } from "@/ui/mobile/money";
import { ENTRY_NAME } from "@/ui/mobile/entry-name";
import { Skeleton } from "@/ui/mobile/list";
import { DataTable, PageHeader, Panel, StatCard } from "@/ui/desktop/page";

const greeting = () => { const h = new Date().getHours(); return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening"; };

/** Desktop dashboard: balances, what is owed, latest money movement and what needs attention. */
export default function DesktopDashboard() {
  const { data: me, hasModule } = useMe();
  const money = useMoneySummary();
  const billing = useBillingSummary();
  const due = useDue();
  const txns = useTxns({});
  const now = new Date();
  const report = useMoneyReport(isoDate(new Date(now.getFullYear(), now.getMonth(), 1)), isoDate(now));
  const m = money.data;
  const hasMoney = hasModule("MONEY"), hasBilling = hasModule("BILLING"), hasPayroll = hasModule("PAYROLL");

  const attention: { label: string; value?: string; href: string; tone?: "warn" }[] = [];
  if (m && m.untraced.count > 0) attention.push({ label: `${m.untraced.count} expense${m.untraced.count === 1 ? "" : "s"} not traced to a fund`, value: m.untraced.amount, href: "/money/txns", tone: "warn" });
  if (m && m.payables.overdue > 0) attention.push({ label: `${m.payables.overdue} credit purchase${m.payables.overdue === 1 ? "" : "s"} overdue`, value: m.payables.outstanding, href: "/money/payables", tone: "warn" });
  if (billing.data && BigInt(billing.data.overdue) > 0n) attention.push({ label: "Customers with overdue bills", value: billing.data.overdue, href: "/billing/customers", tone: "warn" });
  if (billing.data && billing.data.unbilledChallans.count > 0) attention.push({ label: `${billing.data.unbilledChallans.count} challan${billing.data.unbilledChallans.count === 1 ? "" : "s"} not billed yet`, value: billing.data.unbilledChallans.total, href: "/billing/bills/new" });
  const waiting = due.data?.workers.filter((w) => BigInt(w.toPayNow) > 0n).length ?? 0;
  if (waiting > 0) attention.push({ label: `${waiting} worker${waiting === 1 ? "" : "s"} waiting to be paid`, value: due.data?.totalToPay, href: "/payroll" });

  const maxCat = Math.max(1, ...(report.data?.byCategory.map((c) => Number(c.amount)) ?? [1]));

  return (
    <>
      <PageHeader title={`${greeting()}, ${me?.user.name.split(" ")[0] ?? ""}`}
        description={now.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" })} />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {hasMoney && <StatCard label="Cash in hand" loading={money.isLoading} value={m && <Amount paise={m.cash} />} hint={m ? `In today ₹${Number(m.today.in) / 100} · out ₹${Number(m.today.out) / 100}` : undefined} />}
        {hasMoney && <StatCard label="In bank" loading={money.isLoading} value={m && <Amount paise={m.bank} />} />}
        {hasBilling && <StatCard label="To receive from customers" loading={billing.isLoading} value={billing.data && <Amount paise={billing.data.outstanding} />} hint={billing.data && BigInt(billing.data.overdue) > 0n ? "Some overdue" : undefined} />}
        {hasMoney && <StatCard label="Funds left to spend" loading={money.isLoading} value={m && <Amount paise={m.funds.remaining} />} hint={m ? `${m.funds.active} active funds` : undefined} />}
        {hasMoney && <StatCard label="To pay suppliers" loading={money.isLoading} value={m && <Amount paise={m.payables.outstanding} />} hint={m && m.payables.overdue > 0 ? `${m.payables.overdue} overdue` : undefined} />}
        {hasPayroll && <StatCard label="Workers to pay" loading={due.isLoading} value={due.data && <Amount paise={due.data.totalToPay} />} hint={due.data ? `Advances out ₹${Number(due.data.advancesOut) / 100}` : undefined} />}
        {hasBilling && <StatCard label="Collected this month" loading={billing.isLoading} value={billing.data && <Amount paise={billing.data.collected.total} />} />}
        {hasMoney && <StatCard label="Net this month" loading={report.isLoading} value={report.data && <Amount paise={report.data.net} tone="auto" />} />}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        {hasMoney && (
          <Panel title="Latest transactions" className="lg:col-span-2" action={<Link href="/money/txns" className="text-sm font-medium text-brand">View all</Link>}>
            <DataTable rows={txns.data?.slice(0, 8)} loading={txns.isLoading} empty="No transactions yet."
              columns={[
                { key: "date", header: "Date", cell: (t) => <span className="text-muted">{shortDate(t.date)}</span> },
                { key: "what", header: "Details", cell: (t) => <div><p className={t.voidedAt ? "font-medium text-muted line-through" : "font-medium"}>{t.counterpartyName ?? t.category?.name ?? (t.direction === "IN" ? "Money in" : t.direction === "OUT" ? "Money out" : "Transfer")}</p><p className="text-xs text-muted">{[t.category?.name, t.account.name].filter(Boolean).join(" · ")}</p></div> },
                { key: "amount", header: "Amount", align: "right", cell: (t) => <Amount paise={t.amount} tone={t.direction === "IN" ? "in" : t.direction === "OUT" ? "out" : "none"} className="font-semibold" /> },
              ]} />
          </Panel>
        )}

        <div className="space-y-6">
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
              {hasPayroll && <Link href="/payroll/attendance" className="flex items-center gap-2 rounded-lg border border-border p-3 text-sm font-medium hover:bg-surface"><CalendarCheck size={16} className="text-brand" />Mark attendance</Link>}
              {hasBilling && <Link href="/billing/bills/new" className="flex items-center gap-2 rounded-lg border border-border p-3 text-sm font-medium hover:bg-surface"><FileText size={16} className="text-brand" />Make bill</Link>}
              {hasBilling && <Link href="/billing/challans/new" className="flex items-center gap-2 rounded-lg border border-border p-3 text-sm font-medium hover:bg-surface"><FilePlus2 size={16} className="text-brand" />Add challan</Link>}
              <button onClick={() => openEntry()} className="flex items-center gap-2 rounded-lg border border-border p-3 text-left text-sm font-medium hover:bg-surface"><Plus size={16} className="text-brand" />{ENTRY_NAME}</button>
            </div>
          </Panel>
        </div>
      </div>

      {hasMoney && (
        <Panel title="Where money went this month" className="mt-6" action={<Link href="/money/report" className="text-sm font-medium text-brand">Full report</Link>}>
          <div className="grid gap-x-10 gap-y-4 p-5 md:grid-cols-2">
            {report.isLoading && <Skeleton className="h-24 w-full" />}
            {report.data?.byCategory.slice(0, 8).map((c) => (
              <div key={c.key ?? c.name}>
                <div className="mb-1 flex justify-between text-sm"><span>{c.name}</span><Amount paise={c.amount} className="font-medium" /></div>
                <div className="h-2 overflow-hidden rounded-full bg-surface"><div className="h-full rounded-full bg-brand" style={{ width: `${(Number(c.amount) / maxCat) * 100}%` }} /></div>
              </div>
            ))}
            {report.data && report.data.byCategory.length === 0 && <p className="text-sm text-muted">No spending recorded this month.</p>}
          </div>
        </Panel>
      )}
    </>
  );
}
