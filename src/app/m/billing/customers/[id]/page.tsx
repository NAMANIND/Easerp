"use client";
import { use, useState } from "react";
import Link from "next/link";
import { FilePlus2, FileText, HandCoins } from "lucide-react";
import { useStatement } from "@/features/billing/hooks";
import { PaymentSheet } from "@/features/billing/mobile/payment-sheet";
import { shortDate } from "@/shared/dates";
import { AppBar } from "@/ui/mobile/app-bar";
import { Avatar, ListSkeleton, Row, Section } from "@/ui/mobile/list";
import { Amount } from "@/ui/mobile/money";
import { Segmented } from "@/ui/mobile/segmented";
import { Button } from "@/ui/primitives/button";

export default function CustomerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data: s, isLoading } = useStatement(id);
  const [tab, setTab] = useState<"overview" | "statement">("overview");
  const [pay, setPay] = useState(false);
  const aging: [string, string][] = s ? [["Not due", s.aging.notDue], ["1–15 days", s.aging.d1to15], ["16–30 days", s.aging.d16to30], ["30+ days", s.aging.d30plus]] : [];
  return (
    <>
      <AppBar back title={s?.customer.name ?? "Customer"} />
      {isLoading || !s ? <ListSkeleton rows={3} /> : (
        <main className="space-y-5 pb-8">
          <div className="flex flex-col items-center gap-1 px-4 pt-2 text-center">
            <Avatar name={s.customer.name} />
            <p className="mt-1 text-sm text-muted">{BigInt(s.credit) > 0n ? "Advance credit" : "To receive"}</p>
            <Amount paise={BigInt(s.credit) > 0n ? s.credit : s.balance} tone={BigInt(s.credit) > 0n ? "in" : "none"} className="text-4xl font-bold tracking-tight" />
            {BigInt(s.overdueTotal) > 0n && <p className="text-sm text-danger"><Amount paise={s.overdueTotal} /> overdue</p>}
          </div>
          <div className="grid grid-cols-3 gap-2 px-4">
            <Button onClick={() => setPay(true)} className="h-16 flex-col gap-1 text-sm"><HandCoins size={22} />Payment</Button>
            <Link href={`/billing/challans/new?customerId=${id}`} className="flex h-16 flex-col items-center justify-center gap-1 rounded-xl bg-brand-soft text-sm font-semibold text-brand active:scale-[0.98]"><FilePlus2 size={22} />Challan</Link>
            <Link href={`/billing/bills/new?customerId=${id}`} className="flex h-16 flex-col items-center justify-center gap-1 rounded-xl bg-brand-soft text-sm font-semibold text-brand active:scale-[0.98]"><FileText size={22} />Bill</Link>
          </div>
          <Segmented value={tab} onChange={setTab} options={[{ value: "overview", label: "Overview" }, { value: "statement", label: "Statement" }]} />
          {tab === "overview" ? (
            <>
              <Section title="Ageing">{aging.map(([l, v]) => <Row key={l} chevron={false} title={l} trailing={<Amount paise={v} className="font-semibold" />} />)}</Section>
              <Section title="Not billed yet"><Row chevron={false} title={`${s.unbilledCount} open challan${s.unbilledCount === 1 ? "" : "s"}`} trailing={<Amount paise={s.unbilledTotal} className="font-semibold" />} /></Section>
            </>
          ) : (
            <Section>
              {[...s.entries].reverse().map((e, i) => (
                <Row key={i} chevron={false} title={e.label} subtitle={shortDate(e.date)}
                  trailing={<div><Amount paise={BigInt(e.credit) > 0n ? e.credit : e.debit} tone={BigInt(e.credit) > 0n ? "in" : "none"} className="font-semibold" /><p className="text-xs text-muted">bal <Amount paise={e.balance} /></p></div>} />
              ))}
            </Section>
          )}
        </main>
      )}
      {s && <PaymentSheet customerId={id} name={s.customer.name} due={s.balance} open={pay} onClose={() => setPay(false)} />}
    </>
  );
}
