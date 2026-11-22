"use client";
import type { OrgDetail } from "@/features/admin/orgs-hooks";
import { Button } from "@/ui/primitives/button";
import { Panel } from "@/ui/desktop/page";

/** Suspend / reactivate (temporary) and archive / restore (retire). Nothing here deletes data. */
export function DangerTab({ org, onChangeStatus, onArchive }: { org: OrgDetail; onChangeStatus: () => void; onArchive: () => void }) {
  const active = org.status === "ACTIVE";
  const archived = org.status === "ARCHIVED";
  const siblings = (org.client?.firms ?? []).filter((f) => f.id !== org.id && f.status !== "ARCHIVED");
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
              <li>An archived firm no longer counts toward the client&apos;s firm limit.</li>
              {org.isPrimary && siblings.length > 0 && (
                <li className="font-medium text-warning">This is the client&apos;s Primary firm. Archiving it does not touch the client&apos;s other {siblings.length === 1 ? "firm" : `${siblings.length} firms`} ({siblings.map((f) => f.name).join(", ")}): they stay active, and the client&apos;s Primary owner will lose the ability to add firms or manage their teams until the Primary firm is restored.</li>
              )}
            </ul>
            <Button variant="outline" size="sm" onClick={onArchive}>Archive organization</Button>
          </div>
        </Panel>
      )}
    </div>
  );
}
