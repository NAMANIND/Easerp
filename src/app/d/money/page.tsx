"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeftRight, BarChart3, Briefcase, PiggyBank, Receipt } from "lucide-react";
import { fundTitle } from "@/features/money/desktop/labels";
import { useFunds, useMoneySummary, useTxns } from "@/features/money/hooks";
import { shortDate, dateTime } from "@/shared/dates";
import { Amount } from "@/ui/mobile/money";
import { TraceTag } from "@/ui/desktop/money-chips";
import { DataTable, PageHeader, Panel, StatCard } from "@/ui/desktop/page";

const LINKS = [
  { href: "/money/txns", label: "Transactions", hint: "Search, filter, export", icon: Receipt },
  { href: "/money/funds", label: "Funds", hint: "Where each payment went", icon: PiggyBank },
  { href: "/money/contracts", label: "Contracts", hint: "Group a job's money", icon: Briefcase },
  { href: "/money/payables", label: "To pay", hint: "Credit purchases", icon: Receipt },
  { href: "/money/move", label: "Move cash", hint: "Cash ⇄ bank", icon: ArrowLeftRight },
  { href: "/money/report", label: "Report", hint: "Where money went", icon: BarChart3 },
];

/** Finances overview: balances, today, what needs attention, funds and the latest movements. */
export default function MoneyOverview() {
  const router = useRouter();
  const { data: s, isLoading } = useMoneySummary();
  const funds = useFunds("active");
  const txns = useTxns({});
  const attention = s ? [
    s.untraced.count > 0 && { href: "/money/txns?chip=untraced", label: `${s.untraced.count} expense${s.untraced.count === 1 ? "" : "s"} not traced to a fund`, value: s.untraced.amount },
    s.payables.overdue > 0 && { href: "/money/payables?filter=overdue", label: `${s.payables.overdue} credit purchase${s.payables.overdue === 1 ? "" : "s"} overdue`, value: s.payables.outstanding },
  ].filter(Boolean) as { href: string; label: string; value: string }[] : [];

  return (
    <>
      <PageHeader title="Finances" description="Money in, money out, and where every rupee went." />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {s?.accounts.slice(0, 2).map((a) => <StatCard key={a.id} label={a.name} value={<Amount paise={a.balance} />} hint={a.kind === "CASH" ? "Cash" : a.kind === "BANK" ? "Bank" : "Wallet"} />)}
        {isLoading && <><StatCard label="Cash" loading value={null} /><StatCard label="Bank" loading value={null} /></>}
        <StatCard label="Funds left to spend" loading={isLoading} value={s && <Amount paise={s.funds.remaining} />} hint={s ? `${s.funds.active} active funds` : undefined} />
        <StatCard label="To pay suppliers" loading={isLoading} value={s && <Amount paise={s.payables.outstanding} />} hint={s ? `${s.payables.open} open${s.payables.overdue ? ` · ${s.payables.overdue} overdue` : ""}` : undefined} />
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <StatCard label="Money in today" loading={isLoading} value={s && <Amount paise={s.today.in} tone="in" />} />
        <StatCard label="Money out today" loading={isLoading} value={s && <Amount paise={s.today.out} tone="out" />} />
      </div>

      {attention.length > 0 && (
        <Panel title="Needs attention" className="mt-6 border-amber-200">
          <ul className="divide-y divide-border">{attention.map((a) => <li key={a.href}><Link href={a.href} className="flex items-center justify-between px-5 py-3 text-sm text-warning transition hover:bg-amber-50/60"><span>{a.label}</span><Amount paise={a.value} className="font-semibold" /></Link></li>)}</ul>
        </Panel>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Panel title="Latest transactions" className="lg:col-span-2" action={<Link href="/money/txns" className="text-sm font-medium text-brand">View all</Link>}>
          <DataTable rows={txns.data?.slice(0, 7)} loading={txns.isLoading} empty="No transactions yet." onRowClick={() => router.push("/money/txns")}
            columns={[
              { key: "d", header: "Date", cell: (t) => <span className="text-muted">{dateTime(t.date, t.createdAt)}</span> },
              { key: "w", header: "Details", cell: (t) => <div><p className={t.voidedAt ? "font-medium line-through opacity-50" : "font-medium"}>{t.counterpartyName ?? t.category?.name ?? (t.direction === "IN" ? "Money in" : t.direction === "OUT" ? "Money out" : "Transfer")}</p><p className="text-xs text-muted">{t.account.name}</p></div> },
              { key: "t", header: "Fund", cell: (t) => <TraceTag direction={t.direction} status={t.derived?.tracedStatus ?? ""} voided={!!t.voidedAt} /> },
              { key: "a", header: "Amount", align: "right", cell: (t) => <Amount paise={t.amount} tone={t.direction === "IN" ? "in" : t.direction === "OUT" ? "out" : "none"} className="font-semibold" /> },
            ]} />
        </Panel>
        <div className="space-y-6">
          <Panel title="Active funds" action={<Link href="/money/funds" className="text-sm font-medium text-brand">All funds</Link>}>
            <ul className="divide-y divide-border">
              {funds.data?.slice(0, 5).map((f) => (
                <li key={f.id}><Link href={`/money/funds/${f.id}`} className="block px-5 py-3 transition hover:bg-surface/60">
                  <div className="flex items-center justify-between text-sm"><span className="truncate font-medium">{fundTitle(f)}</span><Amount paise={f.remaining} className="shrink-0 font-semibold" /></div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface"><div className="h-full rounded-full bg-brand" style={{ width: `${Math.min(100, f.spentPct)}%` }} /></div>
                </Link></li>
              ))}
              {funds.data?.length === 0 && <li className="px-5 py-8 text-center text-sm text-muted">No active funds.</li>}
            </ul>
          </Panel>
          <Panel title="Go to">
            <div className="grid grid-cols-2 gap-2 p-4">
              {LINKS.map(({ href, label, hint, icon: Icon }) => (
                <Link key={href} href={href} className="rounded-lg border border-border p-3 transition hover:bg-surface"><Icon size={16} className="text-brand" /><p className="mt-2 text-sm font-medium">{label}</p><p className="text-xs text-muted">{hint}</p></Link>
              ))}
            </div>
          </Panel>
        </div>
      </div>
    </>
  );
}
