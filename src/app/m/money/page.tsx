"use client";
import Link from "next/link";
import { AlertTriangle, ArrowDownLeft, ArrowLeftRight, ArrowUpRight, BarChart3, Briefcase, ChevronRight, Landmark, PiggyBank, Receipt, Wallet } from "lucide-react";
import { useMoneySummary } from "@/features/money/hooks";
import { useMe } from "@/shared/use-me";
import { AppBar } from "@/ui/mobile/app-bar";
import { Row, Section, Skeleton } from "@/ui/mobile/list";
import { Amount } from "@/ui/mobile/money";

/** Finances home: balances, what needs attention, then the places to go. */
export default function MoneyHome() {
  const { data: s, isLoading } = useMoneySummary();
  const { can } = useMe();
  const attention = s ? [
    s.untraced.count > 0 && { href: "/money/txns?chip=untraced", label: `${s.untraced.count} expense${s.untraced.count === 1 ? "" : "s"} not traced to a fund`, value: s.untraced.amount },
    s.payables.overdue > 0 && { href: "/money/payables?filter=overdue", label: `${s.payables.overdue} credit purchase${s.payables.overdue === 1 ? "" : "s"} overdue`, value: s.payables.outstanding },
  ].filter(Boolean) as { href: string; label: string; value: string }[] : [];

  return (
    <>
      <AppBar large title="Finances" subtitle="Money in, money out" />
      <main className="space-y-6 pb-8">
        {isLoading || !s ? <div className="px-4"><Skeleton className="h-28 w-full rounded-card" /></div> : (
          <div className="mx-4 grid grid-cols-2 gap-3">
            <div className="rounded-card bg-brand p-4 text-brand-ink"><Wallet size={20} /><p className="mt-3 text-xs opacity-80">Cash in hand</p><Amount paise={s.cash} className="text-2xl font-bold" /></div>
            <div className="rounded-card bg-brand-soft p-4 text-brand"><Landmark size={20} /><p className="mt-3 text-xs opacity-80">In bank</p><Amount paise={s.bank} className="text-2xl font-bold" /></div>
          </div>
        )}
        {s && (
          <div className="mx-4 grid grid-cols-2 divide-x divide-border rounded-card border border-border">
            <div className="p-4"><p className="flex items-center gap-1 text-xs text-muted"><ArrowDownLeft size={14} className="text-success" />In today</p><Amount paise={s.today.in} className="text-lg font-semibold" /></div>
            <div className="p-4"><p className="flex items-center gap-1 text-xs text-muted"><ArrowUpRight size={14} className="text-danger" />Out today</p><Amount paise={s.today.out} className="text-lg font-semibold" /></div>
          </div>
        )}

        {attention.length > 0 && (
          <section className="space-y-2">
            <h2 className="flex items-center gap-1.5 px-5 text-xs font-semibold uppercase tracking-wide text-warning"><AlertTriangle size={14} />Needs attention</h2>
            <div className="mx-4 divide-y divide-amber-200 overflow-hidden rounded-card border border-amber-200 bg-amber-50">
              {attention.map((a) => (
                <Link key={a.href} href={a.href} className="flex min-h-14 items-center gap-3 px-4 py-3 transition active:bg-amber-100">
                  <span className="flex-1 text-sm font-medium text-ink">{a.label}</span>
                  <Amount paise={a.value} className="text-sm font-semibold" />
                  <ChevronRight size={18} className="text-warning/70" />
                </Link>
              ))}
            </div>
          </section>
        )}

        <Section>
          <Row href="/money/txns" leading={<Receipt className="text-brand" />} title="Transactions" subtitle="Search, filter, edit" />
          <Row href="/money/funds" leading={<PiggyBank className="text-brand" />} title="Funds" subtitle={s ? `${s.funds.active} active` : undefined} trailing={s && <Amount paise={s.funds.remaining} className="font-semibold" />} />
          <Row href="/money/contracts" leading={<Briefcase className="text-brand" />} title="Projects" subtitle="Money received and spent for one job" />
          <Row href="/money/payables" leading={<Receipt className="text-brand" />} title="To pay (credit purchases)" subtitle={s && s.payables.overdue ? `${s.payables.overdue} overdue` : undefined} trailing={s && <Amount paise={s.payables.outstanding} className="font-semibold" />} />
        </Section>
        <Section>
          {can("money:transfer") && <Row href="/money/move" leading={<ArrowLeftRight className="text-brand" />} title="Move cash ⇄ bank" subtitle="Not income or expense" />}
          <Row href="/money/report" leading={<BarChart3 className="text-brand" />} title="Money report" subtitle="In, out, by category, funds" />
        </Section>
      </main>
    </>
  );
}
