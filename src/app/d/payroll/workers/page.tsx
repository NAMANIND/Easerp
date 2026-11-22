"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Download, Plus, Search } from "lucide-react";
import { AddWorkerDialog } from "@/features/payroll/desktop/dialogs";
import { useWorkerPages } from "@/features/payroll/desktop/hooks";
import { useSites } from "@/features/payroll/hooks";
import type { WorkerListItem } from "@/features/payroll/types";
import { formatINR } from "@/shared/money";
import { Amount } from "@/ui/mobile/money";
import { Button } from "@/ui/primitives/button";
import { DInput, DSelect } from "@/ui/desktop/controls";
import { DataTable, PageHeader, Panel } from "@/ui/desktop/page";
import { LoadMore } from "@/ui/desktop/paging";
import { InitialAvatar } from "@/ui/desktop/payroll-bits";
import { FilterPill } from "@/ui/desktop/payroll-bits";

const FILTERS = [["all", "All"], ["to_pay", "To pay"], ["owes_advance", "Owes advance"], ["weekly", "Weekly"], ["daily", "Daily"], ["monthly", "Monthly"], ["left", "Left"]] as const;
const cycleLabel = (w: WorkerListItem) => [...new Set(w.sites.map((s) => s.cycle.toLowerCase()))].join(", ") || "—";

/** Download the current list as CSV. */
function exportCsv(rows: WorkerListItem[]) {
  const head = ["Name", "Phone", "Sites", "Cycle", "To pay now", "Balance", "Status"];
  const body = rows.map((w) => [w.name, w.phone ?? "", w.sites.map((s) => s.siteName).join(" / "), cycleLabel(w), formatINR(w.toPayNow, { decimals: true }), formatINR(w.balance, { decimals: true }), w.leftOn ? "Left" : "Active"]);
  const csv = [head, ...body].map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  a.download = "workers.csv";
  a.click();
}

export default function WorkersPage() {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<(typeof FILTERS)[number][0]>("all");
  const [siteId, setSiteId] = useState("");
  const [adding, setAdding] = useState(false);
  const { data: sites } = useSites();
  const { items: data, isLoading, hasMore, fetchingMore, loadMore } = useWorkerPages({ q, filter, siteId: siteId || undefined });

  return (
    <>
      <PageHeader title="Workers" description="Everyone who works for you, with what they are owed."
        actions={<><Button size="sm" variant="outline" disabled={!data?.length} onClick={() => data && exportCsv(data)}><Download size={16} />Export</Button><Button size="sm" onClick={() => setAdding(true)}><Plus size={16} />Add worker</Button></>} />
      <Panel>
        <div className="flex flex-wrap items-center gap-3 border-b border-border p-4">
          <div className="relative w-72"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" /><DInput value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name or phone" className="pl-9" /></div>
          <DSelect value={siteId} onChange={(e) => setSiteId(e.target.value)} className="w-44"><option value="">All sites</option>{sites?.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</DSelect>
          <div className="flex flex-wrap gap-1.5">{FILTERS.map(([v, l]) => <FilterPill key={v} active={filter === v} onClick={() => setFilter(v)}>{l}</FilterPill>)}</div>
        </div>
        <DataTable rows={data} loading={isLoading} empty={q ? "No one matches that search." : "No workers yet. Add the first one."} onRowClick={(w) => router.push(`/payroll/workers/${w.id}`)}
          columns={[
            { key: "name", header: "Worker", cell: (w) => <div className="flex items-center gap-3"><InitialAvatar name={w.name} muted={!!w.leftOn} /><div><p className="font-medium">{w.name}</p>{w.phone && <p className="text-xs text-muted">{w.phone}</p>}</div></div> },
            { key: "sites", header: "Sites", cell: (w) => w.sites.map((s) => s.siteName).join(", ") || <span className="text-muted">No site yet</span> },
            { key: "cycle", header: "Pay cycle", cell: (w) => <span className="capitalize text-muted">{cycleLabel(w)}</span> },
            { key: "rate", header: "Rate / day", cell: (w) => w.sites[0] ? <Amount paise={w.sites[0].ratePerDay} /> : <span className="text-muted">—</span> },
            { key: "now", header: "To pay now", align: "right", cell: (w) => BigInt(w.toPayNow) > 0n ? <Amount paise={w.toPayNow} className="font-semibold" /> : <span className="text-muted">—</span> },
            { key: "bal", header: "Balance", align: "right", cell: (w) => BigInt(w.balance) < 0n ? <span className="text-danger"><Amount paise={(-BigInt(w.balance)).toString()} /> <span className="text-xs">advance</span></span> : <Amount paise={w.balance} className="text-muted" /> },
            { key: "st", header: "Status", cell: (w) => <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${w.leftOn ? "bg-surface text-muted" : "bg-green-50 text-success"}`}>{w.leftOn ? "Left" : "Active"}</span> },
          ]} />
        <LoadMore count={data?.length ?? 0} hasMore={hasMore} loading={fetchingMore} onMore={loadMore} />
      </Panel>
      {adding && <AddWorkerDialog open onClose={() => setAdding(false)} />}
    </>
  );
}
