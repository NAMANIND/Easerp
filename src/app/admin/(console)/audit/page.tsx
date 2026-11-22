"use client";
import Link from "next/link";
import { useState } from "react";
import { actionLabel, ENTITY_TYPES, useAuditLog, useOrgOptions, type AuditEntry, type AuditFilters } from "@/features/admin/audit-hooks";
import { DField, DInput, DSelect } from "@/ui/desktop/controls";
import { DataTable, Modal, PageHeader, Panel, relTime } from "@/ui/desktop/page";
import { Button } from "@/ui/primitives/button";

const full = (iso: string) => new Date(iso).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "medium" });
const pretty = (v: unknown) => (v == null ? "—" : JSON.stringify(v, null, 2));

/** Audit log: every sensitive change on the platform and inside client organizations. */
export default function AuditPage() {
  const [f, setF] = useState<AuditFilters>({ orgId: "", action: "", entityType: "" });
  const [action, setAction] = useState("");
  const { data, isLoading, hasNextPage, fetchNextPage, isFetchingNextPage } = useAuditLog(f);
  const { data: orgs } = useOrgOptions();
  const [open, setOpen] = useState<AuditEntry | null>(null);
  const rows = data?.pages.flatMap((p) => p.items);

  return (
    <>
      <PageHeader title="Audit log" description="Who did what, and when. Entries are never edited or removed." />
      <Panel>
        <form className="flex flex-wrap items-end gap-3 border-b border-border px-5 py-4" onSubmit={(e) => { e.preventDefault(); setF({ ...f, action: action.trim() }); }}>
          <DField label="Organization" className="w-56"><DSelect value={f.orgId} onChange={(e) => setF({ ...f, orgId: e.target.value })}><option value="">All organizations</option>{orgs?.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</DSelect></DField>
          <DField label="Action starts with" className="w-52"><DInput value={action} onChange={(e) => setAction(e.target.value)} placeholder="e.g. org. or payout." /></DField>
          <DField label="Entity" className="w-48"><DSelect value={f.entityType} onChange={(e) => setF({ ...f, entityType: e.target.value })}><option value="">Any</option>{ENTITY_TYPES.map((t) => <option key={t} value={t}>{t.replace(/_/g, " ")}</option>)}</DSelect></DField>
          <Button size="sm" variant="outline">Apply</Button>
          {(f.orgId || f.action || f.entityType) && <Button type="button" size="sm" variant="ghost" onClick={() => { setF({ orgId: "", action: "", entityType: "" }); setAction(""); }}>Clear</Button>}
        </form>

        <DataTable rows={rows} loading={isLoading} onRowClick={setOpen} empty="No entries match these filters."
          columns={[
            { key: "when", header: "When", cell: (a) => <span className="text-muted" title={full(a.createdAt)}>{relTime(a.createdAt)}</span> },
            { key: "action", header: "Action", cell: (a) => <div><p className="font-medium">{actionLabel(a.action)}</p><p className="text-xs text-muted">{a.action}</p></div> },
            { key: "actor", header: "By", cell: (a) => <span className="flex items-center gap-2">{a.actor?.name ?? <span className="text-muted">System</span>}{a.actorIsAdmin && <span className="rounded-full bg-brand-soft px-2 py-0.5 text-xs font-medium text-brand">Admin</span>}</span> },
            { key: "org", header: "Organization", cell: (a) => (a.orgId ? <Link href={`/admin/orgs/${a.orgId}`} onClick={(e) => e.stopPropagation()} className="font-medium text-brand hover:underline">{a.org?.name ?? a.orgId}</Link> : <span className="text-muted">Platform</span>) },
            { key: "reason", header: "Reason", cell: (a) => <span className="line-clamp-1 max-w-56 text-muted">{a.reason ?? "—"}</span> },
          ]} />
        {hasNextPage && <div className="border-t border-border p-4 text-center"><Button size="sm" variant="outline" disabled={isFetchingNextPage} onClick={() => fetchNextPage()}>{isFetchingNextPage ? "Loading…" : "Load more"}</Button></div>}
      </Panel>

      <Modal open={!!open} onClose={() => setOpen(null)} title={open ? actionLabel(open.action) : ""} width="max-w-2xl">
        {open && (
          <div className="space-y-4 text-sm">
            <dl className="grid grid-cols-[110px_1fr] gap-y-2">
              <dt className="text-muted">When</dt><dd>{full(open.createdAt)}</dd>
              <dt className="text-muted">By</dt><dd>{open.actor ? `${open.actor.name}${open.actor.email ? ` (${open.actor.email})` : ""}` : "System"}{open.actorIsAdmin && " · platform admin"}</dd>
              <dt className="text-muted">Organization</dt><dd>{open.orgId ? <Link href={`/admin/orgs/${open.orgId}`} className="text-brand hover:underline">{open.org?.name ?? open.orgId}</Link> : "Platform"}</dd>
              <dt className="text-muted">Entity</dt><dd>{open.entityType}{open.entityId && <span className="text-muted"> · {open.entityId}</span>}</dd>
              {open.reason && <><dt className="text-muted">Reason</dt><dd>{open.reason}</dd></>}
            </dl>
            <div className="grid gap-3 md:grid-cols-2">
              <div><p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted">Before</p><pre className="max-h-72 overflow-auto rounded-lg bg-surface p-3 text-xs">{pretty(open.before)}</pre></div>
              <div><p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted">After</p><pre className="max-h-72 overflow-auto rounded-lg bg-surface p-3 text-xs">{pretty(open.after)}</pre></div>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
