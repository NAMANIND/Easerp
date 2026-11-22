"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Plus, Search } from "lucide-react";
import { useOrgsList } from "@/features/admin/orgs-hooks";
import { usePlans } from "@/features/admin/hooks";
import { Button } from "@/ui/primitives/button";
import { DInput, DSelect } from "@/ui/desktop/controls";
import { DataTable, PageHeader, Panel, StatusPill, relTime } from "@/ui/desktop/page";
import { PrimaryBadge, firmsText } from "@/ui/admin/firm-badge";
import { firmLimit } from "@/shared/firms";

/** Organizations: every client business on the platform. */
export default function OrgsPage() {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [planId, setPlanId] = useState("");
  const { data: plans } = usePlans();
  const list = useOrgsList({ q, status, planId });
  const rows = list.data?.pages.flatMap((p) => p.items);

  return (
    <>
      <PageHeader title="Organizations" description="Every client business on the platform."
        actions={<Link href="/admin/orgs/new"><Button size="sm"><Plus size={16} />New organization</Button></Link>} />
      <Panel>
        <div className="flex flex-wrap items-center gap-3 border-b border-border p-4">
          <div className="relative min-w-60 flex-1">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <DInput value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name or slug" className="pl-9" aria-label="Search organizations" />
          </div>
          <DSelect value={status} onChange={(e) => setStatus(e.target.value)} className="w-40" aria-label="Status">
            <option value="">All statuses</option><option value="ACTIVE">Active</option><option value="SUSPENDED">Suspended</option><option value="ARCHIVED">Archived</option>
          </DSelect>
          <DSelect value={planId} onChange={(e) => setPlanId(e.target.value)} className="w-44" aria-label="Plan">
            <option value="">All plans</option>{plans?.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </DSelect>
        </div>
        <DataTable rows={rows} loading={list.isLoading} onRowClick={(o) => router.push(`/admin/orgs/${o.id}`)}
          empty={q || status || planId ? "No organizations match these filters." : "No organizations yet. Create the first one."}
          columns={[
            { key: "name", header: "Organization", cell: (o) => <div><p className="font-medium">{o.name}</p><p className="text-xs text-muted">{o.slug}</p></div> },
            { key: "client", header: "Client", cell: (o) => o.client ? (
              <div><div className="flex items-center gap-2"><Link href={`/admin/clients/${o.client.id}`} onClick={(e) => e.stopPropagation()} className="font-medium text-brand hover:underline">{o.client.name}</Link>{o.isPrimary && <PrimaryBadge />}</div>
                <p className="text-xs text-muted">{firmsText(o.client.firms.filter((f) => f.status !== "ARCHIVED").length, firmLimit(o.client.maxFirms))}</p></div>
            ) : <span className="text-muted">—</span> },
            { key: "plan", header: "Plan", cell: (o) => o.plan?.name ?? <span className="text-muted">No plan</span> },
            { key: "status", header: "Status", cell: (o) => <StatusPill status={o.status} /> },
            { key: "people", header: "People", align: "right", cell: (o) => <span className="tabular-nums">{o._count.memberships}</span> },
            { key: "sites", header: "Sites", align: "right", cell: (o) => <span className="tabular-nums">{o._count.sites}</span> },
            { key: "created", header: "Created", cell: (o) => <span className="text-muted">{relTime(o.createdAt)}</span> },
          ]} />
        {list.hasNextPage && (
          <div className="border-t border-border p-4 text-center"><Button variant="outline" size="sm" disabled={list.isFetchingNextPage} onClick={() => list.fetchNextPage()}>{list.isFetchingNextPage ? "Loading…" : "Load more"}</Button></div>
        )}
      </Panel>
    </>
  );
}
