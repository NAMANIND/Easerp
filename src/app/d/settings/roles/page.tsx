"use client";
import { useState } from "react";
import { Plus } from "lucide-react";
import { useRoles, useTeamMutation, type Role } from "@/features/team/hooks";
import { api, errText } from "@/features/settings/desktop/kit";
import { ApiError } from "@/shared/api-client";
import { PERMISSIONS } from "@/server/permissions";
import { DField, DInput } from "@/ui/desktop/controls";
import { DataTable, Modal, PageHeader, Panel } from "@/ui/desktop/page";
import { toast } from "@/ui/mobile/toast";
import { Button } from "@/ui/primitives/button";

const AREAS: Record<string, string> = { payroll: "Payroll", billing: "Billing", money: "Finances & money", reports: "Reports", settings: "Settings", users: "Team" };
const ACTION: Record<string, string> = {
  view: "See", attendance: "Mark attendance", advance: "Give advances", pay: "Pay wages", rates: "Change rates & workers", void: "Delete entries",
  challan: "Add challans", bill: "Make bills", payment: "Record payments", add: "Add expenses", receive: "Receive money", transfer: "Move cash/bank", link: "Link to funds", org: "Whole-business reports", edit: "Change settings", manage: "Manage team & roles",
};

export default function RolesSettings() {
  const { data, isLoading, error } = useRoles();
  const [editing, setEditing] = useState<Role | "new" | null>(null);
  const denied = error instanceof ApiError && error.status === 403;
  if (denied) return (<><PageHeader title="Roles" /><p className="rounded-lg border border-border bg-surface px-4 py-3 text-sm text-muted">Only the business owner can manage roles.</p></>);
  return (
    <>
      <PageHeader title="Roles" description="What each role can do. Owner is fixed; the others can be edited, and you can add your own." actions={<Button size="sm" onClick={() => setEditing("new")}><Plus size={16} />New role</Button>} />
      <Panel>
        <DataTable rows={data} loading={isLoading} onRowClick={(r) => setEditing(r)}
          columns={[
            { key: "n", header: "Role", cell: (r) => <span className="font-medium">{r.name}</span> },
            { key: "p", header: "Permissions", cell: (r) => `${r.permissions.length} of ${PERMISSIONS.length}` },
            { key: "m", header: "People", align: "right", cell: (r) => r._count?.memberships ?? 0 },
            { key: "t", header: "", cell: (r) => (r.name === "Owner" ? <span className="text-xs text-muted">Fixed</span> : r.isSystem ? <span className="text-xs text-muted">Built in</span> : <span className="text-xs text-muted">Yours</span>) },
          ]} />
      </Panel>
      {editing && <RoleDialog key={editing === "new" ? "new" : editing.id} role={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
    </>
  );
}

function RoleDialog({ role, onClose }: { role: Role | null; onClose: () => void }) {
  const fixed = role?.name === "Owner";
  const [name, setName] = useState(role?.name ?? "");
  const [perms, setPerms] = useState<Set<string>>(new Set(role?.permissions ?? ["payroll:view"]));
  const m = useTeamMutation(() => (role ? api.patch(`/api/v1/roles/${role.id}`, { name, permissions: [...perms] }) : api.post("/api/v1/roles", { name, permissions: [...perms] })));
  const toggle = (p: string) => setPerms((s) => { const n = new Set(s); if (n.has(p)) n.delete(p); else n.add(p); return n; });
  const grouped = Object.keys(AREAS).map((a) => [a, PERMISSIONS.filter((p) => p.startsWith(a + ":"))] as const);
  return (
    <Modal open onClose={onClose} title={role ? role.name : "New role"} width="max-w-2xl">
      <div className="space-y-5">
        {!role?.isSystem && <DField label="Role name"><DInput value={name} onChange={(e) => setName(e.target.value)} autoFocus={!role} /></DField>}
        {fixed && <p className="text-sm text-muted">The Owner can do everything and cannot be changed.</p>}
        <div className="grid gap-4 sm:grid-cols-2">
          {grouped.map(([area, list]) => (
            <div key={area} className="rounded-lg border border-border">
              <p className="border-b border-border bg-surface/60 px-3 py-2 text-xs font-semibold uppercase tracking-wide text-muted">{AREAS[area]}</p>
              {list.map((p) => (
                <label key={p} className="flex items-center justify-between px-3 py-2 text-sm">
                  <span>{ACTION[p.split(":")[1]!] ?? p}</span>
                  <input type="checkbox" checked={perms.has(p)} disabled={fixed} onChange={() => toggle(p)} className="size-4 accent-[var(--color-brand)]" />
                </label>
              ))}
            </div>
          ))}
        </div>
        {!fixed && <div className="flex justify-end gap-2"><Button size="sm" variant="ghost" onClick={onClose}>Cancel</Button>
          <Button size="sm" disabled={name.trim().length < 2 || perms.size === 0 || m.isPending} onClick={() => m.mutate(undefined as never, { onSuccess: () => { toast("Saved"); onClose(); }, onError: (e) => toast(errText(e), { tone: "error" }) })}>Save role</Button></div>}
      </div>
    </Modal>
  );
}
