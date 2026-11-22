"use client";
import type { OrgDetail } from "@/features/admin/orgs-hooks";
import { Button } from "@/ui/primitives/button";
import { Panel } from "@/ui/desktop/page";

export function DangerTab({ org, onChangeStatus }: { org: OrgDetail; onChangeStatus: () => void }) {
  const active = org.status === "ACTIVE";
  return (
    <Panel title={active ? "Suspend this organization" : "Reactivate this organization"} className="max-w-2xl border-red-200">
      <div className="space-y-4 p-5 text-sm">
        {active ? <ul className="list-disc space-y-1 pl-5 text-muted"><li>Everyone in the business is signed out right away and cannot sign in.</li><li>Nothing is deleted: data, bills and money records stay exactly as they are.</li><li>You can reactivate at any time.</li></ul>
          : <p className="text-muted">Currently {org.status.toLowerCase()}{org.suspendReason ? `: ${org.suspendReason}` : ""}. Reactivating lets people sign in again.</p>}
        <Button variant={active ? "danger" : "primary"} size="sm" onClick={onChangeStatus}>{active ? "Suspend organization" : "Reactivate organization"}</Button>
      </div>
    </Panel>
  );
}
