"use client";
import { Can } from "@/ui/can";
import Link from "next/link";
import { BarChart3, FilePlus2, FileText, HandCoins, Receipt, Settings, Users } from "lucide-react";
import { useBills, useBillingSummary } from "@/features/billing/hooks";
import { shortDate, dateTime } from "@/shared/dates";
import { AppBar } from "@/ui/mobile/app-bar";
import { Avatar, EmptyState, ListSkeleton, Row, Section } from "@/ui/mobile/list";
import { Amount } from "@/ui/mobile/money";

/** Billing home: Make bill and Add challan are the two primary actions. */
export default function BillingHome() {
  const { data: s } = useBillingSummary();
  const { data: bills, isLoading } = useBills();
  const open = s?.unbilledChallans.count ?? 0;
  return (
    <>
      <AppBar large title="Billing" action={<Link href="/settings/billing" aria-label="Bill settings" className="grid size-11 place-items-center rounded-full text-ink active:bg-surface"><Settings size={22} /></Link>} />
      <main className="space-y-6">
        <div className="grid grid-cols-2 gap-3 px-4">
          <Can p="billing:bill"><Link href="/billing/bills/new" className="flex min-h-32 flex-col justify-between rounded-card bg-brand p-4 text-brand-ink transition active:scale-[0.98]">
            <FileText size={30} />
            <span><span className="block text-lg font-semibold leading-tight">Make bill</span><span className="block text-xs opacity-80">{open > 0 ? `${open} open challan${open === 1 ? "" : "s"}` : "From challans or new"}</span></span>
          </Link></Can>
          <Can p="billing:challan"><Link href="/billing/challans/new" className="flex min-h-32 flex-col justify-between rounded-card bg-brand-soft p-4 text-brand transition active:scale-[0.98]">
            <FilePlus2 size={30} />
            <span><span className="block text-lg font-semibold leading-tight">Add challan</span><span className="block text-xs opacity-80">Record a paper bill</span></span>
          </Link></Can>
        </div>
        <Link href="/billing/customers" className="mx-4 flex items-center gap-3 rounded-card border border-border p-4 transition active:bg-surface">
          <span className="grid size-11 place-items-center rounded-xl bg-brand-soft text-brand"><Users size={22} /></span>
          <span className="flex-1 font-semibold">Customers</span>
        </Link>
        <div className="mx-4 grid grid-cols-2 gap-px overflow-hidden rounded-card border border-border bg-border">
          {[["To receive", s?.outstanding], ["Overdue", s?.overdue, true], ["Collected this month", s?.collected.total], ["Not billed yet", s?.unbilledChallans.total]].map(([label, v, red]) => (
            <div key={label as string} className="bg-bg p-4"><p className="text-xs font-medium text-muted">{label as string}</p><Amount paise={(v as string) ?? "0"} className={`text-xl font-bold ${red && BigInt((v as string) ?? "0") > 0n ? "text-danger" : ""}`} /></div>
          ))}
        </div>
        <Section>
          <Row href="/billing/challans" leading={<FilePlus2 className="text-brand" />} title="All challans" subtitle="Open, billed and paper-only" />
          <Row href="/billing/payments" leading={<HandCoins className="text-brand" />} title="All payments" subtitle="Everything received, by period" />
          <Row href="/billing/bills" leading={<Receipt className="text-brand" />} title="All bills" subtitle="Search and filter by paid, overdue, deleted" />
          <Row href="/billing/report" leading={<BarChart3 className="text-brand" />} title="Billing report" subtitle="Sales, GST, ageing, top customers" />
        </Section>
        {isLoading ? <ListSkeleton rows={3} /> : !bills?.length ? <EmptyState title="No bills yet" hint="Add challans, then turn them into a bill, or make a new bill directly." /> : (
          <Section title="Recent bills">
            {bills.map((b) => <Row key={b.id} href={`/billing/bills/${b.id}`} leading={<Avatar name={b.customer.name} />} title={b.customer.name} subtitle={`${b.number} · ${dateTime(b.date, b.createdAt)}`} trailing={<Amount paise={b.total} className="font-semibold" />} />)}
          </Section>
        )}
      </main>
    </>
  );
}
