"use client";
import Link from "next/link";
import { FilePlus2, FileText, Users } from "lucide-react";
import { useBills, useBillingSummary } from "@/features/billing/hooks";
import { shortDate } from "@/shared/dates";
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
      <AppBar large title="Billing" />
      <main className="space-y-6">
        <div className="grid grid-cols-2 gap-3 px-4">
          <Link href="/billing/bills/new" className="flex min-h-32 flex-col justify-between rounded-card bg-brand p-4 text-brand-ink transition active:scale-[0.98]">
            <FileText size={30} />
            <span><span className="block text-lg font-semibold leading-tight">Make bill</span><span className="block text-xs opacity-80">{open > 0 ? `${open} open challan${open === 1 ? "" : "s"}` : "From challans or new"}</span></span>
          </Link>
          <Link href="/billing/challans/new" className="flex min-h-32 flex-col justify-between rounded-card bg-brand p-4 text-brand-ink transition active:scale-[0.98]">
            <FilePlus2 size={30} />
            <span><span className="block text-lg font-semibold leading-tight">Add challan</span><span className="block text-xs opacity-80">Record a paper bill</span></span>
          </Link>
        </div>
        <Link href="/billing/customers" className="mx-4 flex items-center gap-3 rounded-card border border-border p-4 transition active:bg-surface">
          <span className="grid size-11 place-items-center rounded-xl bg-brand-soft text-brand"><Users size={22} /></span>
          <span className="flex-1 font-semibold">Customers</span>
        </Link>
        <div className="mx-4 grid grid-cols-2 divide-x divide-border rounded-card border border-border">
          <div className="p-4"><p className="text-xs font-medium text-muted">To receive</p><Amount paise={s?.outstanding ?? "0"} className="text-xl font-bold" /></div>
          <div className="p-4"><p className="text-xs font-medium text-muted">Not billed yet</p><Amount paise={s?.unbilledChallans.total ?? "0"} className="text-xl font-bold" /></div>
        </div>
        {isLoading ? <ListSkeleton rows={3} /> : !bills?.length ? <EmptyState title="No bills yet" hint="Add challans, then turn them into a bill, or make a new bill directly." /> : (
          <Section title="Recent bills">
            {bills.map((b) => <Row key={b.id} href={`/billing/bills/${b.id}`} leading={<Avatar name={b.customer.name} />} title={b.customer.name} subtitle={`${b.number} · ${shortDate(b.date)}`} trailing={<Amount paise={b.total} className="font-semibold" />} />)}
          </Section>
        )}
      </main>
    </>
  );
}
