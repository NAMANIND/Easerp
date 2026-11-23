"use client";
import { Can } from "@/ui/can";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FilePlus2, FileText, HandCoins, Users } from "lucide-react";
import { useState } from "react";
import { PaymentDialog } from "@/features/billing/desktop/payment-dialog";
import { BillStatusPill } from "@/features/billing/desktop/common";
import { useBills, useBillingReport, useBillingSummary } from "@/features/billing/hooks";
import { isoDate, shortDate, dateTime } from "@/shared/dates";
import { DataTable, PageHeader, Panel, StatCard } from "@/ui/desktop/page";
import { Amount } from "@/ui/mobile/money";
import { Button } from "@/ui/primitives/button";

/** Billing overview: what is owed, ageing, recent bills and quick actions. */
export default function BillingOverview() {
  const router = useRouter();
  const s = useBillingSummary();
  const bills = useBills();
  const now = new Date();
  const report = useBillingReport(isoDate(new Date(now.getFullYear(), now.getMonth(), 1)), isoDate(now));
  const [paying, setPaying] = useState(false);
  const d = s.data;
  const ag = report.data?.aging;
  const buckets: [string, string | undefined, string][] = [["Not yet due", ag?.notDue, "bg-brand"], ["1–15 days late", ag?.d1to15, "bg-amber-400"], ["16–30 days late", ag?.d16to30, "bg-orange-500"], ["Over 30 days", ag?.d30plus, "bg-red-500"]];
  const max = Math.max(1, ...buckets.map(([, v]) => Number(v ?? 0)));

  return (
    <>
      <PageHeader title="Billing" description="Challans, bills and what customers owe you."
        actions={<>
          <Can p="billing:payment"><Button size="sm" variant="outline" onClick={() => setPaying(true)}><HandCoins size={16} />Record payment</Button></Can>
          <Can p="billing:challan"><Link href="/billing/challans/new"><Button size="sm" variant="outline"><FilePlus2 size={16} />Add challan</Button></Link></Can>
          <Can p="billing:bill"><Link href="/billing/bills/new"><Button size="sm"><FileText size={16} />Make bill</Button></Link></Can>
        </>} />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="To receive" loading={s.isLoading} value={d && <Amount paise={d.outstanding} />} hint={d ? `${d.customersWithDues} customers with dues` : undefined} />
        <StatCard label="Overdue" loading={s.isLoading} value={d && <Amount paise={d.overdue} className={BigInt(d.overdue) > 0n ? "text-danger" : ""} />} />
        <StatCard label="Collected this month" loading={s.isLoading} value={d && <Amount paise={d.collected.total} />} hint={d ? `${d.collected.payments} payments` : undefined} />
        <StatCard label="Not billed yet" loading={s.isLoading} value={d && <Amount paise={d.unbilledChallans.total} />} hint={d ? `${d.unbilledChallans.count} open challans` : undefined} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Panel title="Recent bills" className="lg:col-span-2" action={<Link href="/billing/bills" className="text-sm font-medium text-brand">All bills</Link>}>
          <DataTable rows={bills.data} loading={bills.isLoading} empty="No bills yet. Make your first bill." onRowClick={(b) => router.push(`/billing/bills/${b.id}`)}
            columns={[
              { key: "no", header: "Bill", cell: (b) => <span className="font-medium">{b.number}</span> },
              { key: "c", header: "Customer", cell: (b) => b.customer.name },
              { key: "d", header: "Date", cell: (b) => <span className="text-muted">{dateTime(b.date, b.createdAt)}</span> },
              { key: "s", header: "Status", cell: (b) => <BillStatusPill bill={b} /> },
              { key: "t", header: "Total", align: "right", cell: (b) => <Amount paise={b.total} className="font-semibold" /> },
            ]} />
        </Panel>

        <div className="space-y-6">
          <Panel title="Ageing of dues" action={<Link href="/billing/report" className="text-sm font-medium text-brand">Report</Link>}>
            <div className="space-y-4 p-5">
              {buckets.map(([label, v, color]) => (
                <div key={label}>
                  <div className="mb-1 flex justify-between text-sm"><span>{label}</span><Amount paise={v ?? "0"} className="font-medium" /></div>
                  <div className="h-2 overflow-hidden rounded-full bg-surface"><div className={`h-full rounded-full ${color}`} style={{ width: `${(Number(v ?? 0) / max) * 100}%` }} /></div>
                </div>
              ))}
            </div>
          </Panel>
          <Panel title="Go to">
            <div className="grid grid-cols-2 gap-2 p-4">
              <Link href="/billing/customers" className="flex items-center gap-2 rounded-lg border border-border p-3 text-sm font-medium hover:bg-surface"><Users size={16} className="text-brand" />Customers</Link>
              <Link href="/billing/challans" className="flex items-center gap-2 rounded-lg border border-border p-3 text-sm font-medium hover:bg-surface"><FilePlus2 size={16} className="text-brand" />Challans</Link>
              <Link href="/billing/payments" className="flex items-center gap-2 rounded-lg border border-border p-3 text-sm font-medium hover:bg-surface"><HandCoins size={16} className="text-brand" />Payments</Link>
              <Link href="/settings/billing" className="flex items-center gap-2 rounded-lg border border-border p-3 text-sm font-medium hover:bg-surface"><FileText size={16} className="text-brand" />Bill settings</Link>
            </div>
          </Panel>
        </div>
      </div>
      {paying && <PaymentDialog open onClose={() => setPaying(false)} />}
    </>
  );
}
