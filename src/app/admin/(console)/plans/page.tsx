"use client";
import { useState } from "react";
import { Plus } from "lucide-react";
import { usePlans } from "@/features/admin/hooks";
import { useSavePlan, type PlanInput } from "@/features/admin/plans-hooks";
import { MODULES, type PlanRow } from "@/features/admin/types";
import { ApiError } from "@/shared/api-client";
import { DField, DInput, DTextarea, Toggle } from "@/ui/desktop/controls";
import { DataTable, Modal, PageHeader, Panel } from "@/ui/desktop/page";
import { toast } from "@/ui/mobile/toast";
import { Button } from "@/ui/primitives/button";

const limit = (n: number | null) => (n == null ? <span className="text-muted">Unlimited</span> : n);

/** Plans: what each tier includes. Orgs pick modules and limits from their plan. */
export default function PlansPage() {
  const { data, isLoading } = usePlans();
  const [editing, setEditing] = useState<PlanRow | "new" | null>(null);
  return (
    <>
      <PageHeader title="Plans" description="Modules and limits each client gets. Changing a plan does not change organizations already on it." actions={<Button size="sm" onClick={() => setEditing("new")}><Plus size={16} />New plan</Button>} />
      <Panel>
        <DataTable rows={data} loading={isLoading} onRowClick={(p) => setEditing(p)} empty="No plans yet. Create the first one."
          columns={[
            { key: "name", header: "Plan", cell: (p) => <div><p className="font-medium">{p.name}</p><p className="text-xs text-muted">{p.code}</p></div> },
            { key: "modules", header: "Modules", cell: (p) => <div className="flex flex-wrap gap-1">{p.modules.map((m) => <span key={m} className="rounded-md bg-surface px-2 py-0.5 text-xs">{MODULES.find(([k]) => k === m)?.[1] ?? m}</span>)}</div> },
            { key: "users", header: "Max users", cell: (p) => limit(p.maxUsers) },
            { key: "sites", header: "Max sites", cell: (p) => limit(p.maxSites) },
            { key: "orgs", header: "Organizations", align: "right", cell: (p) => <span className="tabular-nums">{p._count.orgs}</span> },
            { key: "active", header: "Status", cell: (p) => <span className={p.active ? "font-medium text-success" : "text-muted"}>{p.active ? "Active" : "Inactive"}</span> },
          ]} />
      </Panel>
      {editing && <PlanModal key={editing === "new" ? "new" : editing.id} plan={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
    </>
  );
}

function PlanModal({ plan, onClose }: { plan: PlanRow | null; onClose: () => void }) {
  const save = useSavePlan(plan?.id ?? null);
  const [f, setF] = useState({ code: plan?.code ?? "", name: plan?.name ?? "", maxUsers: plan?.maxUsers?.toString() ?? "", maxSites: plan?.maxSites?.toString() ?? "", note: plan?.note ?? "", active: plan?.active ?? true });
  const [modules, setModules] = useState<Set<string>>(new Set(plan?.modules ?? ["MONEY"]));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const num = (v: string) => (v.trim() === "" ? null : Number(v));

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setErrors({});
    const body: PlanInput = { ...(plan ? {} : { code: f.code.trim() }), name: f.name.trim(), maxUsers: num(f.maxUsers), maxSites: num(f.maxSites), modules: [...modules], note: f.note.trim() || null, ...(plan ? { active: f.active } : {}) };
    save.mutate(body, {
      onSuccess: () => { toast(plan ? "Plan saved" : "Plan created"); onClose(); },
      onError: (err) => { if (err instanceof ApiError) { setErrors(err.fields ?? {}); if (!err.fields) toast(err.message, { tone: "error" }); } else toast("Could not save", { tone: "error" }); },
    });
  }
  const toggle = (m: string) => setModules((s) => { const n = new Set(s); n.has(m) ? n.delete(m) : n.add(m); return n; });

  return (
    <Modal open onClose={onClose} title={plan ? `Edit ${plan.name}` : "New plan"}>
      <form onSubmit={submit} className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <DField label="Name" error={errors.name}><DInput value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} autoFocus required /></DField>
          <DField label="Code" hint={plan ? "Fixed after creation" : "Lowercase letters, numbers, dashes"} error={errors.code}>
            <DInput value={f.code} onChange={(e) => setF({ ...f, code: e.target.value.toLowerCase() })} disabled={!!plan} required />
          </DField>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <DField label="Max users" hint="Leave blank for unlimited" error={errors.maxUsers}><DInput value={f.maxUsers} inputMode="numeric" onChange={(e) => /^\d*$/.test(e.target.value) && setF({ ...f, maxUsers: e.target.value })} /></DField>
          <DField label="Max sites" hint="Leave blank for unlimited" error={errors.maxSites}><DInput value={f.maxSites} inputMode="numeric" onChange={(e) => /^\d*$/.test(e.target.value) && setF({ ...f, maxSites: e.target.value })} /></DField>
        </div>
        <div>
          <p className="mb-2 text-sm font-medium">Modules included</p>
          <div className="divide-y divide-border rounded-lg border border-border">
            {MODULES.map(([k, l]) => <div key={k} className="flex items-center justify-between px-3 py-2.5 text-sm"><span>{l}</span><Toggle checked={modules.has(k)} onChange={() => toggle(k)} label={l} /></div>)}
          </div>
          {errors.modules && <p className="mt-1 text-xs text-danger">{errors.modules}</p>}
        </div>
        <DField label="Note" error={errors.note}><DTextarea rows={2} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></DField>
        {plan && <div className="flex items-center justify-between rounded-lg border border-border px-3 py-2.5 text-sm"><span>Active<span className="block text-xs text-muted">Inactive plans cannot be picked for new organizations</span></span><Toggle checked={f.active} onChange={(v) => setF({ ...f, active: v })} label="Active" /></div>}
        <div className="flex justify-end gap-2 pt-2"><Button type="button" variant="ghost" size="sm" onClick={onClose}>Cancel</Button><Button size="sm" disabled={save.isPending || !f.name.trim() || modules.size === 0}>{save.isPending ? "Saving…" : "Save plan"}</Button></div>
      </form>
    </Modal>
  );
}
