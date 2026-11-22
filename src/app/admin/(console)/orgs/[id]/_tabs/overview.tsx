"use client";
import { useOrgMembers, type OrgDetail } from "@/features/admin/orgs-hooks";
import { MODULES } from "@/features/admin/types";
import { Panel, StatCard, StatusPill } from "@/ui/desktop/page";

export function OverviewTab({ org }: { org: OrgDetail }) {
  const { data: m } = useOrgMembers(org.id);
  const owner = m?.members.find((x) => x.role.name === "Owner");
  const on = org.modules.filter((x) => x.enabled).map((x) => x.module);
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="People" value={org._count.memberships} />
        <StatCard label="Sites" value={org._count.sites} />
        <StatCard label="Workers" value={org._count.workers} />
        <StatCard label="Customers" value={org._count.customers} />
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Owner">
          <div className="p-5 text-sm">
            {owner ? <><p className="font-medium">{owner.user.name}</p><p className="text-muted">{owner.user.email ?? owner.user.phone}</p></> : m?.pendingInvites.length ? <p className="text-muted">Invite sent to {m.pendingInvites[0]!.email ?? m.pendingInvites[0]!.phone}, not accepted yet.</p> : <p className="text-muted">No owner yet. Issue an invite from the Users tab.</p>}
          </div>
        </Panel>
        <Panel title="Account">
          <dl className="divide-y divide-border text-sm">
            <div className="flex justify-between px-5 py-3"><dt className="text-muted">Status</dt><dd><StatusPill status={org.status} /></dd></div>
            <div className="flex justify-between px-5 py-3"><dt className="text-muted">Plan</dt><dd>{org.plan?.name ?? "No plan"}</dd></div>
            <div className="flex justify-between px-5 py-3"><dt className="text-muted">Modules</dt><dd className="text-right">{MODULES.filter(([k]) => on.includes(k)).map(([, l]) => l).join(", ") || "None"}</dd></div>
            {org.suspendReason && <div className="flex justify-between px-5 py-3"><dt className="text-muted">Suspended because</dt><dd className="max-w-xs text-right">{org.suspendReason}</dd></div>}
          </dl>
        </Panel>
      </div>
    </div>
  );
}
