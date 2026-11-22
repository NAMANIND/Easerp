"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Plus, Search } from "lucide-react";
import { clientLimit, firmsUsed, useClientsList } from "@/features/admin/clients-hooks";
import { Button } from "@/ui/primitives/button";
import { DInput } from "@/ui/desktop/controls";
import { DataTable, PageHeader, Panel, StatusPill, relTime } from "@/ui/desktop/page";
import { PrimaryBadge, firmsText } from "@/ui/admin/firm-badge";

/** Clients: each customer of ours, with the firms (separate businesses) it runs. */
export default function ClientsPage() {
  const router = useRouter();
  const [q, setQ] = useState("");
  const list = useClientsList(q);
  const rows = list.data?.pages.flatMap((p) => p.items);

  return (
    <>
      <PageHeader title="Clients" description="Each client can run up to 3 firms. Every firm keeps completely separate books."
        actions={<Link href="/admin/orgs/new"><Button size="sm"><Plus size={16} />New organization</Button></Link>} />
      <Panel>
        <div className="border-b border-border p-4">
          <div className="relative max-w-sm">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <DInput value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search client or firm name" className="pl-9" aria-label="Search clients" />
          </div>
        </div>
        <DataTable rows={rows} loading={list.isLoading} onRowClick={(c) => router.push(`/admin/clients/${c.id}`)} empty={q ? "No clients match." : "No clients yet."}
          columns={[
            { key: "name", header: "Client", cell: (c) => <span className="font-medium">{c.name}</span> },
            { key: "firms", header: "Firms", cell: (c) => (
              <ul className="space-y-1">
                {c.firms.map((f) => (
                  <li key={f.id} className="flex items-center gap-2 text-sm">
                    <Link href={`/admin/orgs/${f.id}`} onClick={(e) => e.stopPropagation()} className="hover:underline">{f.name}</Link>
                    {f.isPrimary && <PrimaryBadge />}{f.status !== "ACTIVE" && <StatusPill status={f.status} />}
                  </li>
                ))}
              </ul>
            ) },
            { key: "limit", header: "Limit", cell: (c) => <span className="text-muted">{firmsText(firmsUsed(c), clientLimit(c))}</span> },
            { key: "created", header: "Created", cell: (c) => <span className="text-muted">{relTime(c.createdAt)}</span> },
          ]} />
        {list.hasNextPage && (
          <div className="border-t border-border p-4 text-center"><Button variant="outline" size="sm" disabled={list.isFetchingNextPage} onClick={() => list.fetchNextPage()}>{list.isFetchingNextPage ? "Loading…" : "Load more"}</Button></div>
        )}
      </Panel>
    </>
  );
}
