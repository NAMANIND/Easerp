"use client";
import { Can } from "@/ui/can";
import { useRouter } from "next/navigation";
import { Plus, Search } from "lucide-react";
import { useState } from "react";
import { CustomerDialog } from "@/features/billing/desktop/customer-dialog";
import { FilterTabs, Pill, downloadCsv, rupees, useDebounced } from "@/features/billing/desktop/common";
import { useCustomerPages } from "@/features/billing/desktop/lists";
import { DataTable, PageHeader, Panel } from "@/ui/desktop/page";
import { LoadMore } from "@/ui/desktop/paging";
import { Amount } from "@/ui/mobile/money";
import { Button } from "@/ui/primitives/button";

const FILTERS = [["all", "All"], ["", "Active"], ["archived", "Archived"], ["dues", "Has dues"], ["overdue", "Overdue"], ["unbilled", "Unbilled challans"]] as const;

export default function CustomersPage() {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<(typeof FILTERS)[number][0]>("all");
  const [adding, setAdding] = useState(false);
  const { items: data, isLoading, hasMore, fetchingMore, loadMore } = useCustomerPages({ q: useDebounced(q), filter });
  const totalDue = (data ?? []).reduce((s, c) => s + BigInt(c.balance), 0n);
  return (
    <>
      <PageHeader title="Customers" description={data ? `${data.length}${hasMore ? "+" : ""} shown · ${(Number(totalDue) / 100).toLocaleString("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 })} due` : undefined}
        actions={<>
          <Button size="sm" variant="outline" disabled={!data?.length} onClick={() => downloadCsv("customers.csv", ["Name", "Phone", "GSTIN", "Due", "Credit", "Overdue", "Unbilled"], (data ?? []).map((c) => [c.name, c.phone ?? "", c.gstin ?? "", rupees(c.balance), rupees(c.credit), rupees(c.overdueTotal), rupees(c.unbilledTotal)]))}>Export CSV</Button>
          <Can p="billing:challan"><Button size="sm" onClick={() => setAdding(true)}><Plus size={16} />Add customer</Button></Can>
        </>} />
      <Panel>
        <div className="flex flex-wrap items-center gap-3 border-b border-border p-4">
          <div className="relative w-72"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name or phone" className="h-9 w-full rounded-lg border border-border bg-bg pl-9 pr-3 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20" /></div>
          <FilterTabs value={filter} onChange={setFilter} options={FILTERS} />
        </div>
        <DataTable rows={data} loading={isLoading} empty={q ? "No customers match." : "No customers yet."} onRowClick={(c) => router.push(`/billing/customers/${c.id}`)}
          columns={[
            { key: "n", header: "Customer", cell: (c) => <div><p className="font-medium">{c.name}</p>{c.active === false ? <p className="text-xs text-muted">Archived</p> : c.gstin && <p className="text-xs text-muted">{c.gstin}</p>}</div> },
            { key: "p", header: "Phone", cell: (c) => <span className="text-muted">{c.phone ?? "—"}</span> },
            { key: "b", header: "Due", align: "right", cell: (c) => BigInt(c.balance) > 0n ? <Amount paise={c.balance} className="font-semibold" /> : BigInt(c.credit) > 0n ? <span className="text-success"><Amount paise={c.credit} /> credit</span> : <span className="text-muted">—</span> },
            { key: "o", header: "Overdue", align: "right", cell: (c) => BigInt(c.overdueTotal) > 0n ? <Amount paise={c.overdueTotal} className="font-semibold text-danger" /> : <span className="text-muted">—</span> },
            { key: "u", header: "Unbilled", align: "right", cell: (c) => c.unbilledCount > 0 ? <span className="inline-flex items-center gap-2"><Pill tone="amber">{c.unbilledCount}</Pill><Amount paise={c.unbilledTotal} /></span> : <span className="text-muted">—</span> },
          ]} />
        <LoadMore count={data?.length ?? 0} hasMore={hasMore} loading={fetchingMore} onMore={loadMore} />
      </Panel>
      {adding && <CustomerDialog open onClose={() => setAdding(false)} onSaved={(id) => router.push(`/billing/customers/${id}`)} />}
    </>
  );
}
