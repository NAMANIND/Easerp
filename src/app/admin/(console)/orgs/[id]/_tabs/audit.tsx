"use client";
import { useOrgAudit } from "@/features/admin/orgs-hooks";
import { Panel, relTime } from "@/ui/desktop/page";
import { Skeleton } from "@/ui/mobile/list";

/** This organization's audit trail (newest first). */
export function AuditTab({ orgId }: { orgId: string }) {
  const { data, isLoading } = useOrgAudit(orgId);
  return (
    <Panel title="Audit log">
      <ul className="divide-y divide-border">
        {isLoading && Array.from({ length: 5 }, (_, i) => <li key={i} className="px-5 py-3.5"><Skeleton className="h-4 w-2/3" /></li>)}
        {data?.map((a) => (
          <li key={a.id} className="flex items-start justify-between gap-4 px-5 py-3 text-sm">
            <div className="min-w-0"><p className="font-medium">{a.action}{a.actorIsAdmin && <span className="ml-2 rounded bg-brand-soft px-1.5 py-0.5 text-[10px] font-semibold uppercase text-brand">Admin</span>}</p>
              <p className="text-xs text-muted">{a.entityType}{a.reason ? ` · ${a.reason}` : ""}</p></div>
            <span className="shrink-0 text-xs text-muted">{relTime(a.createdAt)}</span>
          </li>
        ))}
        {data?.length === 0 && <li className="px-5 py-12 text-center text-sm text-muted">No activity yet.</li>}
      </ul>
    </Panel>
  );
}
