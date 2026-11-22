"use client";
import Link from "next/link";
import { use, useState } from "react";
import { Archive, ChevronLeft, Eye, PauseCircle, PlayCircle, RotateCcw } from "lucide-react";
import { useOrg, useOrgMutation } from "@/features/admin/orgs-hooks";
import { api, ApiError } from "@/shared/api-client";
import { Button } from "@/ui/primitives/button";
import { cn } from "@/ui/cn";
import { Skeleton } from "@/ui/mobile/list";
import { toast } from "@/ui/mobile/toast";
import { StatusPill, relTime } from "@/ui/desktop/page";
import { ReasonModal } from "@/ui/admin/reason-modal";
import { AuditTab } from "./_tabs/audit";
import { DangerTab } from "./_tabs/danger";
import { ModulesTab } from "./_tabs/modules";
import { OverviewTab } from "./_tabs/overview";
import { PlanTab } from "./_tabs/plan";
import { SettingsTab } from "./_tabs/settings";
import { UsersTab } from "./_tabs/users";
import { FirmsTab } from "./_tabs/firms";
import { PrimaryBadge } from "@/ui/admin/firm-badge";

const TABS = [["overview", "Overview"], ["modules", "Modules"], ["plan", "Plan & limits"], ["firms", "Firms"], ["users", "Users"], ["settings", "Settings"], ["audit", "Audit"], ["danger", "Danger"]] as const;
type Tab = (typeof TABS)[number][0];

export default function OrgDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data: org, isLoading, error } = useOrg(id);
  const [tab, setTab] = useState<Tab>("overview");
  const [viewAs, setViewAs] = useState(false);
  const [status, setStatus] = useState(false);
  const [archiving, setArchiving] = useState(false);

  const impersonate = useOrgMutation(({ reason, readOnly }: { reason: string; readOnly: boolean }) => api.post(`/api/admin/orgs/${id}/impersonate`, { reason, readOnly }));
  // Active -> suspend, Archived -> restore, Suspended -> reactivate.
  const toggle = useOrgMutation(({ reason }: { reason: string }) => api.post(`/api/admin/orgs/${id}/${org?.status === "ACTIVE" ? "suspend" : org?.status === "ARCHIVED" ? "restore" : "reactivate"}`, { reason }));
  const archive = useOrgMutation(({ reason }: { reason: string }) => api.post(`/api/admin/orgs/${id}/archive`, { reason }));

  if (error instanceof ApiError) return <p className="py-20 text-center text-muted">{error.status === 404 ? "Organization not found." : error.message}</p>;
  const active = org?.status === "ACTIVE";
  const archived = org?.status === "ARCHIVED";

  return (
    <>
      <Link href="/admin/orgs" className="mb-4 inline-flex items-center gap-1 text-sm text-muted hover:text-ink"><ChevronLeft size={16} />Organizations</Link>
      <header className="mb-6 flex flex-wrap items-start justify-between gap-4">
        {isLoading || !org ? <Skeleton className="h-14 w-72" /> : (
          <div>
            <div className="flex items-center gap-3"><h1 className="text-2xl font-semibold tracking-tight">{org.name}</h1><StatusPill status={org.status} />{org.isPrimary && <PrimaryBadge className="text-xs" />}</div>
            <p className="mt-1 text-sm text-muted">{org.client && <><Link href={`/admin/clients/${org.client.id}`} className="font-medium text-brand hover:underline">{org.client.name}</Link> · </>}{org.slug} · {org.plan?.name ?? "No plan"} · created {relTime(org.createdAt)}</p>
          </div>
        )}
        {org && (
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" disabled={!active} onClick={() => setViewAs(true)}><Eye size={16} />View as org</Button>
            <Button variant={active ? "outline" : "soft"} size="sm" onClick={() => setStatus(true)}>{active ? <><PauseCircle size={16} />Suspend</> : archived ? <><RotateCcw size={16} />Restore</> : <><PlayCircle size={16} />Reactivate</>}</Button>
          </div>
        )}
      </header>

      <div role="tablist" className="mb-6 flex gap-1 overflow-x-auto border-b border-border">
        {TABS.map(([k, label]) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
            className={cn("-mb-px shrink-0 border-b-2 px-4 py-2.5 text-sm font-medium transition", tab === k ? "border-brand text-brand" : "border-transparent text-muted hover:text-ink", k === "danger" && tab !== k && "hover:text-danger")}>{label}</button>
        ))}
      </div>

      {org && (
        <>
          {tab === "overview" && <OverviewTab org={org} />}
          {tab === "modules" && <ModulesTab org={org} />}
          {tab === "plan" && <PlanTab org={org} />}
          {tab === "firms" && <FirmsTab org={org} />}
          {tab === "users" && <UsersTab org={org} />}
          {tab === "settings" && <SettingsTab org={org} />}
          {tab === "audit" && <AuditTab orgId={org.id} />}
          {tab === "danger" && <DangerTab org={org} onChangeStatus={() => setStatus(true)} onArchive={() => setArchiving(true)} />}
        </>
      )}

      <ReasonModal open={viewAs} onClose={() => setViewAs(false)} title="View as this organization" readOnlyOption minLength={5} confirmLabel="Open view" busy={impersonate.isPending}
        description="You will see the business exactly as its owner does. Your reason is recorded, and everything you do is logged."
        onConfirm={(reason, readOnly) => impersonate.mutate({ reason, readOnly }, {
          onSuccess: () => { setViewAs(false); window.open("/", "_blank"); toast("Opened in a new tab. End it from the audit trail or sign out of the tab."); },
          onError: (e) => toast(e instanceof ApiError ? e.message : "Failed", { tone: "error" }),
        })} />
      <ReasonModal open={status} onClose={() => setStatus(false)} title={active ? "Suspend organization" : archived ? "Restore organization" : "Reactivate organization"} danger={active} confirmLabel={active ? "Suspend" : archived ? "Restore" : "Reactivate"} busy={toggle.isPending}
        description={active ? "Everyone in this business is signed out and cannot sign in. Their data is kept untouched." : archived ? "The organization returns to Active and people can sign in again." : "People in this business can sign in again."}
        onConfirm={(reason) => toggle.mutate({ reason }, { onSuccess: () => { setStatus(false); toast(active ? "Organization suspended" : archived ? "Organization restored" : "Organization reactivated"); }, onError: (e) => toast(e instanceof ApiError ? e.message : "Failed", { tone: "error" }) })} />
      <ReasonModal open={archiving} onClose={() => setArchiving(false)} title="Archive organization" danger confirmLabel="Archive" busy={archive.isPending}
        description="Archiving retires this business: everyone is signed out and it moves out of the main list. Nothing is deleted, and you can restore it later."
        onConfirm={(reason) => archive.mutate({ reason }, { onSuccess: () => { setArchiving(false); toast("Organization archived"); }, onError: (e) => toast(e instanceof ApiError ? e.message : "Failed", { tone: "error" }) })} />
    </>
  );
}
