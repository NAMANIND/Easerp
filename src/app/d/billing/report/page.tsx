"use client";
import Link from "next/link";
import { useState } from "react";
import { Printer } from "lucide-react";
import { FilterTabs, PERIODS, downloadCsv, printHtml, rangeFor, rupees } from "@/features/billing/desktop/common";
import { useBillingReport } from "@/features/billing/hooks";
import { shortDate } from "@/shared/dates";
import { DataTable, PageHeader, Panel, StatCard } from "@/ui/desktop/page";
import { Amount } from "@/ui/mobile/money";
import { Button } from "@/ui/primitives/button";

/** Billing report: sales and GST split, collected, ageing, by customer, top items. */
export default function BillingReportPage() {
  const [kind, setKind] = useState<(typeof PERIODS)[number][0]>("month");
  const [from, to] = rangeFor(kind);
  const { data: r, isLoading } = useBillingReport(from, to);
  const ag = r?.aging;
  const buckets: [string, string | undefined, string][] = [["Not yet due", ag?.notDue, "bg-brand"], ["1–15 days late", ag?.d1to15, "bg-amber-400"], ["16–30 days late", ag?.d16to30, "bg-orange-500"], ["Over 30 days", ag?.d30plus, "bg-red-500"]];
  const max = Math.max(1, ...buckets.map(([, v]) => Number(v ?? 0)));

  const csv = () => r && downloadCsv(`billing-report-${from}-${to}.csv`, ["Section", "Item", "Amount (₹)"], [
    ["Sales", "Total", rupees(r.sales.total)], ["Sales", "Taxable", rupees(r.sales.taxable)], ["GST", "CGST", rupees(r.gst.cgst)], ["GST", "SGST", rupees(r.gst.sgst)], ["GST", "IGST", rupees(r.gst.igst)],
    ["Collected", "Total", rupees(r.collected.total)], ["Outstanding", "Total", rupees(r.outstanding)], ["Overdue", "Total", rupees(r.overdue)],
    ...r.byCustomer.map((c) => ["By customer", c.name, rupees(c.total)] as [string, string, string]), ...r.topItems.map((i) => ["Top items", i.name, rupees(i.amount)] as [string, string, string]),
  ]);
  const print = () => r && printHtml(`Billing report · ${shortDate(from)} to ${shortDate(to)}`, `<table><tbody>${[["Sales", r.sales.total], ["Taxable value", r.sales.taxable], ["CGST", r.gst.cgst], ["SGST", r.gst.sgst], ["IGST", r.gst.igst], ["Collected", r.collected.total], ["To receive", r.outstanding], ["Overdue", r.overdue]].map(([l, v]) => `<tr><td>${l}</td><td class="r">₹${rupees(v as string)}</td></tr>`).join("")}</tbody></table><table><thead><tr><th>Customer</th><th class="r">Sales</th></tr></thead><tbody>${r.byCustomer.map((c) => `<tr><td>${c.name}</td><td class="r">₹${rupees(c.total)}</td></tr>`).join("")}</tbody></table>`);

  return (
    <>
      <PageHeader title="Billing report" description={`${shortDate(from)} to ${shortDate(to)}`}
        actions={<><Button size="sm" variant="outline" disabled={!r} onClick={csv}>Export CSV</Button><Button size="sm" variant="outline" disabled={!r} onClick={print}><Printer size={15} />Print</Button></>} />
      <div className="mb-5"><FilterTabs value={kind} onChange={setKind} options={PERIODS} /></div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Sales" loading={isLoading} value={r && <Amount paise={r.sales.total} />} hint={r ? `${r.sales.bills} bills` : undefined} />
        <StatCard label="Collected" loading={isLoading} value={r && <Amount paise={r.collected.total} />} hint={r ? `${r.collected.payments} payments` : undefined} />
        <StatCard label="To receive" loading={isLoading} value={r && <Amount paise={r.outstanding} />} />
        <StatCard label="Overdue" loading={isLoading} value={r && <Amount paise={r.overdue} className={BigInt(r.overdue) > 0n ? "text-danger" : ""} />} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Panel title="Sales and GST">
          <ul className="divide-y divide-border text-sm">
            {r && ([["Taxable value", r.sales.taxable], ["CGST", r.gst.cgst], ["SGST", r.gst.sgst], ["IGST", r.gst.igst]] as const).map(([l, v]) => <li key={l} className="flex justify-between px-5 py-3"><span className="text-muted">{l}</span><Amount paise={v} /></li>)}
            {r && <li className="flex justify-between px-5 py-3 font-semibold"><span>Total GST charged</span><Amount paise={r.sales.gst} /></li>}
          </ul>
        </Panel>
        <Panel title="Ageing of dues">
          <div className="space-y-4 p-5">
            {buckets.map(([label, v, color]) => (
              <div key={label}><div className="mb-1 flex justify-between text-sm"><span>{label}</span><Amount paise={v ?? "0"} className="font-medium" /></div><div className="h-2 overflow-hidden rounded-full bg-surface"><div className={`h-full rounded-full ${color}`} style={{ width: `${(Number(v ?? 0) / max) * 100}%` }} /></div></div>
            ))}
          </div>
        </Panel>
        <Panel title="Sales by customer">
          <DataTable rows={r?.byCustomer.map((c) => ({ ...c, id: c.customerId }))} loading={isLoading} empty="No sales in this period."
            columns={[
              { key: "n", header: "Customer", cell: (c) => <Link href={`/billing/customers/${c.customerId}`} className="font-medium hover:text-brand">{c.name}</Link> },
              { key: "b", header: "Bills", align: "right", cell: (c) => c.bills },
              { key: "t", header: "Sales", align: "right", cell: (c) => <Amount paise={c.total} className="font-semibold" /> },
            ]} />
        </Panel>
        <Panel title="Top items">
          <DataTable rows={r?.topItems.map((i) => ({ ...i, id: i.name }))} loading={isLoading} empty="No items sold in this period."
            columns={[
              { key: "n", header: "Item", cell: (i) => <span className="font-medium">{i.name}</span> },
              { key: "q", header: "Sold", align: "right", cell: (i) => Number(i.qty.toFixed(3)) },
              { key: "a", header: "Amount", align: "right", cell: (i) => <Amount paise={i.amount} className="font-semibold" /> },
            ]} />
        </Panel>
      </div>
    </>
  );
}
