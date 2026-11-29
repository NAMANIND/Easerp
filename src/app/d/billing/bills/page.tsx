"use client";
import { Can } from "@/ui/can";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Plus, Search } from "lucide-react";
import { BillStatusPill, FilterTabs, downloadCsv, rupees, useDebounced } from "@/features/billing/desktop/common";
import { useBillPages } from "@/features/billing/desktop/lists";
import { shortDate, dateTime } from "@/shared/dates";
import { DataTable, PageHeader, Panel } from "@/ui/desktop/page";
import { LoadMore } from "@/ui/desktop/paging";
import { Amount } from "@/ui/mobile/money";
import { Button } from "@/ui/primitives/button";

const FILTERS = [["", "All"], ["unpaid", "Unpaid"], ["partial", "Part paid"], ["overdue", "Overdue"], ["paid", "Paid"], ["void", "Deleted"]] as const;

export default function BillsPage() {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [f, setF] = useState<(typeof FILTERS)[number][0]>("");
  const { items: data, isLoading, hasMore, fetchingMore, loadMore } = useBillPages({ q: useDebounced(q), paymentStatus: f });
  const outstanding = (data ?? []).reduce((s, b) => s + (b.status === "ACTIVE" && b.payment ? BigInt(b.payment.outstanding) : 0n), 0n);
  return (
    <>
      <PageHeader title="Bills" description={data ? `${data.length}${hasMore ? "+" : ""} shown · ₹${(Number(outstanding) / 100).toLocaleString("en-IN")} outstanding` : undefined}
        actions={<>
          <Button size="sm" variant="outline" disabled={!data?.length} onClick={() => downloadCsv("bills.csv", ["Bill", "Customer", "Date", "Due", "Status", "Total", "Outstanding"], (data ?? []).map((b) => [b.number, b.customer.name, b.date.slice(0, 10), b.dueDate.slice(0, 10), b.status === "VOID" ? "Deleted" : b.payment?.status ?? "", rupees(b.total), b.payment && b.status === "ACTIVE" ? rupees(b.payment.outstanding) : "0.00"]))}>Export CSV</Button>
          <Can p="billing:bill"><Link href="/billing/bills/new"><Button size="sm"><Plus size={16} />Make bill</Button></Link></Can>
        </>} />
      <Panel>
        <div className="flex flex-wrap items-center gap-3 border-b border-border p-4">
          <div className="relative w-72"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Bill number or customer" className="h-9 w-full rounded-lg border border-border bg-bg pl-9 pr-3 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20" /></div>
          <FilterTabs value={f} onChange={setF} options={FILTERS} />
        </div>
        <DataTable rows={data} loading={isLoading} empty="No bills match." onRowClick={(b) => router.push(`/billing/bills/${b.id}`)}
          columns={[
            { key: "n", header: "Bill", cell: (b) => <div><p className="font-medium">{b.number}</p><p className="text-xs text-muted">{b.type === "GST_INVOICE" ? "GST invoice" : "Simple bill"}</p></div> },
            { key: "c", header: "Customer", cell: (b) => b.customer.name },
            { key: "d", header: "Date", cell: (b) => <span className="text-muted">{dateTime(b.date, b.createdAt)}</span> },
            { key: "due", header: "Due", cell: (b) => <span className="text-muted">{shortDate(b.dueDate)}</span> },
            { key: "s", header: "Status", cell: (b) => <BillStatusPill bill={b} /> },
            { key: "o", header: "Outstanding", align: "right", cell: (b) => b.payment && b.status === "ACTIVE" && BigInt(b.payment.outstanding) > 0n ? <Amount paise={b.payment.outstanding} /> : <span className="text-muted">—</span> },
            { key: "t", header: "Total", align: "right", cell: (b) => <Amount paise={b.total} className="font-semibold" /> },
          ]} />
        <LoadMore count={data?.length ?? 0} hasMore={hasMore} loading={fetchingMore} onMore={loadMore} />
      </Panel>
    </>
  );
}
