"use client";
import { useState } from "react";
import { useOrgMutation, type OrgDetail } from "@/features/admin/orgs-hooks";
import { MODULES } from "@/features/admin/types";
import { api, ApiError } from "@/shared/api-client";
import { Button } from "@/ui/primitives/button";
import { Toggle } from "@/ui/desktop/controls";
import { Panel } from "@/ui/desktop/page";
import { toast } from "@/ui/mobile/toast";

/** Turn modules on or off for this client. Turned-off modules disappear from their app and their API refuses. */
export function ModulesTab({ org }: { org: OrgDetail }) {
  const initial = org.modules.filter((m) => m.enabled).map((m) => m.module);
  const [on, setOn] = useState<string[]>(initial);
  const changed = on.length !== initial.length || on.some((m) => !initial.includes(m));
  const m = useOrgMutation(() => api.put(`/api/admin/orgs/${org.id}/modules`, { modules: on }));
  return (
    <Panel title="Modules" className="max-w-2xl">
      <div className="divide-y divide-border">
        {MODULES.map(([k, label]) => (
          <div key={k} className="flex items-center justify-between px-5 py-4"><div><p className="text-sm font-medium">{label}</p></div><Toggle label={label} checked={on.includes(k)} onChange={(v) => setOn((x) => (v ? [...x, k] : x.filter((y) => y !== k)))} /></div>
        ))}
      </div>
      <div className="flex items-center justify-between border-t border-border px-5 py-3.5">
        <p className="text-xs text-muted">Changes apply immediately for everyone in this business.</p>
        <Button size="sm" disabled={!changed || m.isPending} onClick={() => m.mutate(undefined as never, { onSuccess: () => toast("Modules saved"), onError: (e) => toast(e instanceof ApiError ? e.message : "Failed", { tone: "error" }) })}>Save modules</Button>
      </div>
    </Panel>
  );
}
