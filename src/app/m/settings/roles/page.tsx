"use client";
import { useState } from "react";
import { Plus } from "lucide-react";
import { useRoles, useTeamMutation, type Role } from "@/features/team/hooks";
import { api, ApiError } from "@/shared/api-client";
import { PERMISSIONS } from "@/server/permissions";
import { AppBar } from "@/ui/mobile/app-bar";
import { Badge, EmptyState, ListSkeleton, Row, Section } from "@/ui/mobile/list";
import { toast } from "@/ui/mobile/toast";
import { Button } from "@/ui/primitives/button";
import { Field, Input } from "@/ui/primitives/input";
import { Sheet } from "@/ui/primitives/sheet";

const AREAS: Record<string, string> = { payroll: "Payroll", billing: "Billing", money: "Finances & money", reports: "Reports", settings: "Settings", users: "Team" };
const ACTION: Record<string, string> = {
  view: "See", attendance: "Mark attendance", advance: "Give advances", pay: "Pay wages", rates: "Change rates & workers", void: "Delete entries",
  challan: "Add challans", bill: "Make bills", payment: "Record payments", add: "Add expenses", receive: "Receive money", transfer: "Move cash/bank", link: "Link to funds", org: "Whole-business reports", edit: "Change settings", manage: "Manage team & roles",
};

/** What each role can do. Owner is fixed; the others can be edited, and you can add your own. */
export default function RolesPage() {
  const { data, isLoading, error } = useRoles();
  const [editing, setEditing] = useState<Role | "new" | null>(null);
  const denied = error instanceof ApiError && error.status === 403;
  return (
    <>
      <AppBar back title="Roles" action={!denied && <button aria-label="Add role" onClick={() => setEditing("new")} className="grid size-11 place-items-center rounded-full text-brand active:bg-surface"><Plus size={26} /></button>} />
      <main className="space-y-4 pb-8">
        {denied ? <EmptyState title="Owner only" hint="Only the business owner can manage roles." /> : isLoading ? <ListSkeleton rows={4} /> : (
          <Section>
            {data?.map((r) => (
              <Row key={r.id} onClick={() => setEditing(r)} title={r.name} subtitle={`${r.permissions.length} permissions${r._count ? ` · ${r._count.memberships} people` : ""}`} trailing={r.name === "Owner" ? <Badge>Fixed</Badge> : undefined} />
            ))}
          </Section>
        )}
      </main>
      {editing && <RoleSheet key={editing === "new" ? "new" : editing.id} role={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
    </>
  );
}

function RoleSheet({ role, onClose }: { role: Role | null; onClose: () => void }) {
  const fixed = role?.name === "Owner";
  const [name, setName] = useState(role?.name ?? "");
  const [perms, setPerms] = useState<Set<string>>(new Set(role?.permissions ?? ["payroll:view"]));
  const m = useTeamMutation(() => (role ? api.patch(`/api/v1/roles/${role.id}`, { name, permissions: [...perms] }) : api.post("/api/v1/roles", { name, permissions: [...perms] })));
  const toggle = (p: string) => setPerms((s) => { const n = new Set(s); n.has(p) ? n.delete(p) : n.add(p); return n; });
  const grouped = Object.keys(AREAS).map((a) => [a, PERMISSIONS.filter((p) => p.startsWith(a + ":"))] as const);
  return (
    <Sheet open onClose={onClose} title={role ? role.name : "New role"}>
      <div className="space-y-5">
        {!role?.isSystem && <Field label="Role name"><Input value={name} onChange={(e) => setName(e.target.value)} autoFocus={!role} /></Field>}
        {fixed && <p className="text-sm text-muted">The Owner can do everything and cannot be changed.</p>}
        {grouped.map(([area, list]) => (
          <div key={area}>
            <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted">{AREAS[area]}</p>
            <div className="divide-y divide-border rounded-xl border border-border">
              {list.map((p) => (
                <label key={p} className="flex items-center justify-between px-4 py-3">
                  <span>{ACTION[p.split(":")[1]!] ?? p}</span>
                  <input type="checkbox" checked={perms.has(p)} disabled={fixed} onChange={() => toggle(p)} className="size-5 accent-[var(--color-brand)]" />
                </label>
              ))}
            </div>
          </div>
        ))}
        {!fixed && (
          <div className="sticky -bottom-5 -mx-5 -mb-5 border-t border-border bg-bg px-5 pb-5 pt-3">
            <Button full size="lg" disabled={name.trim().length < 2 || perms.size === 0 || m.isPending}
              onClick={() => m.mutate(undefined as never, { onSuccess: () => { toast("Saved"); onClose(); }, onError: (e) => toast(e instanceof ApiError ? e.message : "Failed", { tone: "error" }) })}>Save role</Button>
          </div>
        )}
      </div>
    </Sheet>
  );
}
