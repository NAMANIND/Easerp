"use client";
import Link from "next/link";
import { Plus } from "lucide-react";
import type { OrgDetail } from "@/features/admin/orgs-hooks";
import { clientLimit, firmsUsed } from "@/features/admin/clients-hooks";
import { Button } from "@/ui/primitives/button";
import { DataTable, Panel, StatusPill } from "@/ui/desktop/page";
import { PrimaryBadge, firmsText } from "@/ui/admin/firm-badge";

/** The client's firms (this one included). Each is a separate business with its own books. */
export function FirmsTab({ org }: { org: OrgDetail }) {
  const client = org.client;
  if (!client) return <p className="py-10 text-center text-sm text-muted">This organization is not linked to a client.</p>;
  const limit = clientLimit(client);
  const used = firmsUsed(client);
  const full = used >= limit;
  return (
    <Panel title={`${client.name} · ${firmsText(used, limit)}`}
      action={<div className="flex items-center gap-3"><Link href={`/admin/clients/${client.id}`} className="text-sm font-medium text-brand">Client page</Link>
        <Link href={`/admin/orgs/new?clientId=${client.id}`} aria-disabled={full} className={full ? "pointer-events-none" : ""}><Button size="sm" disabled={full} title={full ? "All firms are in use" : undefined}><Plus size={16} />Add firm to this client</Button></Link></div>}>
      <DataTable rows={client.firms} empty="No firms."
        columns={[
          { key: "name", header: "Firm", cell: (f) => <div className="flex items-center gap-2"><Link href={`/admin/orgs/${f.id}`} className="font-medium hover:underline">{f.name}</Link>{f.isPrimary && <PrimaryBadge />}{f.id === org.id && <span className="text-xs text-muted">(this firm)</span>}</div> },
          { key: "slug", header: "Short name", cell: (f) => <span className="text-muted">{f.slug}</span> },
          { key: "status", header: "Status", cell: (f) => <StatusPill status={f.status} /> },
        ]} />
      {full && <p className="border-t border-border px-5 py-3 text-xs text-muted">All {limit} firms are in use. Raise the limit on the client page (up to 3) or archive a firm to add another.</p>}
    </Panel>
  );
}
