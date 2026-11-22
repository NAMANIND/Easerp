"use client";
import type { OrgDetail } from "@/features/admin/orgs-hooks";
import { Button } from "@/ui/primitives/button";
import { Panel } from "@/ui/desktop/page";

/** Suspend / reactivate (temporary) and archive / restore (retire). Nothing here deletes data. */
export function DangerTab({ org, onChangeStatus, onArchive }: { org: OrgDetail; onChangeStatus: () => void; onArchive: () => void }) {
  const active = org.status === "ACTIVE";
  const archived = org.status === "ARCHIVED";
  return (
    <div className="max-w-2xl space-y-6">
      <Panel title={active ? "Suspend this organization" : archived ? "Restore this organization" : "Reactivate this organization"} className="border-red-200">
        <div className="space-y-4 p-5 text-sm">
          {active ? <ul className="list-disc space-y-1 pl-5 text-muted"><li>Everyone in the business is signed out right away and cannot sign in.</li><li>Nothing is deleted: data, bills and money records stay exactly as they are.</li><li>You can reactivate at any time.</li></ul>
            : <p className="text-muted">Currently {org.status.toLowerCase()}{org.suspendReason ? `: ${org.suspendReason}` : ""}. {archived ? "Restoring brings it back to Active and lets people sign in again." : "Reactivating lets people sign in again."}</p>}
          <Button variant={active ? "danger" : "primary"} size="sm" onClick={onChangeStatus}>{active ? "Suspend organization" : archived ? "Restore organization" : "Reactivate organization"}</Button>
        </div>
      </Panel>

      {!archived && (
        <Panel title="Archive this organization" className="border-red-200">
          <div className="space-y-4 p-5 text-sm">
            <ul className="list-disc space-y-1 pl-5 text-muted">
              <li>For a client that has left. It works like a suspension, but the organization is filed away from the main list.</li>
              <li>Nothing is deleted. You can restore it any time from the Archived filter.</li>
            </ul>
            <Button variant="outline" size="sm" onClick={onArchive}>Archive organization</Button>
          </div>
        </Panel>
      )}
    </div>
  );
}
