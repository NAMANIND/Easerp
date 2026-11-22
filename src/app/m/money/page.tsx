"use client";
import Link from "next/link";
import { ArrowDownLeft, ArrowUpRight, Landmark, PiggyBank, Receipt, Wallet } from "lucide-react";
import { useMoneySummary } from "@/features/money/hooks";
import { AppBar } from "@/ui/mobile/app-bar";
import { Row, Section, Skeleton } from "@/ui/mobile/list";
import { Amount } from "@/ui/mobile/money";

/** Expenses home: balances, then the four places to go. */
export default function MoneyHome() {
  const { data: s, isLoading } = useMoneySummary();
  return (
    <>
      <AppBar large title="Expenses" subtitle="Money in, money out" />
      <main className="space-y-6">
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
        <Section>
          <Row href="/money/txns" leading={<Receipt className="text-brand" />} title="Transactions" subtitle={s && s.untraced.count ? `${s.untraced.count} not traced` : "All money in and out"} />
          <Row href="/money/funds" leading={<PiggyBank className="text-brand" />} title="Funds" subtitle={s ? `${s.funds.active} active` : undefined} trailing={s && <Amount paise={s.funds.remaining} className="font-semibold" />} />
          <Row href="/money/payables" leading={<Receipt className="text-brand" />} title="To pay (credit purchases)" subtitle={s && s.payables.overdue ? `${s.payables.overdue} overdue` : undefined} trailing={s && <Amount paise={s.payables.outstanding} className="font-semibold" />} />
        </Section>
        <Link href="/money/txns" className="sr-only">Transactions</Link>
      </main>
    </>
  );
}
