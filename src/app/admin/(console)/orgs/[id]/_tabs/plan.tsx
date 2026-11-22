"use client";
import { useState } from "react";
import { useOrgMutation, type OrgDetail } from "@/features/admin/orgs-hooks";
import { usePlans } from "@/features/admin/hooks";
import { api, ApiError } from "@/shared/api-client";
import { Button } from "@/ui/primitives/button";
import { DField, DSelect } from "@/ui/desktop/controls";
import { Panel } from "@/ui/desktop/page";
import { toast } from "@/ui/mobile/toast";

export function PlanTab({ org }: { org: OrgDetail }) {
  const { data: plans } = usePlans();
  const [planId, setPlanId] = useState(org.planId ?? "");
  const picked = plans?.find((p) => p.id === planId);
  const m = useOrgMutation(() => api.patch(`/api/admin/orgs/${org.id}`, { planId: planId || null }));
  const lim = (n: number | null | undefined) => (n ? n : "Unlimited");
  return (
    <div className="grid max-w-4xl gap-6 lg:grid-cols-2">
      <Panel title="Plan"><div className="space-y-4 p-5">
        <DField label="Plan"><DSelect value={planId} onChange={(e) => setPlanId(e.target.value)}><option value="">No plan</option>{plans?.map((p) => <option key={p.id} value={p.id}>{p.name}{p.active ? "" : " (inactive)"}</option>)}</DSelect></DField>
        <p className="text-xs text-muted">Changing the plan updates the limits only. Switch modules on the Modules tab.</p>
        <Button size="sm" disabled={planId === (org.planId ?? "") || m.isPending} onClick={() => m.mutate(undefined as never, { onSuccess: () => toast("Plan updated"), onError: (e) => toast(e instanceof ApiError ? e.message : "Failed", { tone: "error" }) })}>Save plan</Button>
      </div></Panel>
      <Panel title="Limits">
        <dl className="divide-y divide-border text-sm">
          <div className="flex justify-between px-5 py-3"><dt className="text-muted">People</dt><dd>{org._count.memberships} of {lim(picked?.maxUsers)}</dd></div>
          <div className="flex justify-between px-5 py-3"><dt className="text-muted">Sites</dt><dd>{org._count.sites} of {lim(picked?.maxSites)}</dd></div>
          {picked?.note && <div className="px-5 py-3 text-muted">{picked.note}</div>}
        </dl>
      </Panel>
    </div>
  );
}
