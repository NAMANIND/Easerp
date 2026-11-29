"use client";
import { useState } from "react";
import { PERMISSIONS } from "@/server/permissions";
import { api, ApiError } from "@/shared/api-client";
import { useMe } from "@/shared/use-me";
import { toast } from "@/ui/mobile/toast";
import { Button } from "@/ui/primitives/button";
import { Chip } from "@/ui/primitives/chip";
import { useRoles, useTeamMutation, type Member } from "./hooks";

const AREAS: Record<string, string> = { payroll: "Payroll", billing: "Billing", money: "Finances & money", reports: "Reports", settings: "Settings", users: "Team" };
const ACTION: Record<string, string> = {
  view: "See", attendance: "Mark attendance", advance: "Give advances", pay: "Pay wages", rates: "Change rates & workers", void: "Delete entries",
  challan: "Add challans", bill: "Make bills", payment: "Record payments", add: "Add expenses", receive: "Receive money", transfer: "Move cash/bank", link: "Link to funds", org: "Whole-business reports", edit: "Change settings", manage: "Manage team & roles",
};

/**
 * One person's access. The role is only a template: "Follow the role" gives exactly what the role gives; "Custom" starts
 * from the role's list and this person keeps exactly the ticks you leave, adding or removing anything. Phone and desktop.
 */
export function CustomAccess({ member, onDone }: { member: Member; onDone: () => void }) {
  const { data: roles } = useRoles();
  const { can } = useMe();
  const template = roles?.find((r) => r.id === member.role.id)?.permissions ?? [];
  const [custom, setCustom] = useState(!!member.customAccess);
  const [picked, setPicked] = useState<Set<string>>(new Set(member.customAccess ? member.customPermissions : template));
  const wasHad = new Set(member.customAccess ? member.customPermissions : template);
  const save = useTeamMutation(() => api.patch(`/api/v1/members/${member.id}`, custom ? { customAccess: true, customPermissions: [...picked] } : { customAccess: false }));
  const toggle = (p: string) => setPicked((s) => { const n = new Set(s); n.has(p) ? n.delete(p) : n.add(p); return n; });
  const startCustom = () => { setPicked(new Set(member.customAccess ? member.customPermissions : template)); setCustom(true); };
  const changed = custom !== !!member.customAccess || (custom && [...picked].sort().join() !== [...(member.customPermissions ?? [])].sort().join());
  const shown = custom ? picked : new Set(template);
  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <Chip active={!custom} onClick={() => setCustom(false)}>Follow {member.role.name}</Chip>
        <Chip active={custom} onClick={startCustom}>Custom</Chip>
      </div>
      <p className="text-sm text-muted">
        {custom
          ? `${member.user.name} gets exactly what is ticked below, starting from the ${member.role.name} template. Tick to add, untick to remove. The ${member.role.name} role itself does not change.`
          : `${member.user.name} gets whatever the ${member.role.name} role gives, including later changes to the role.`}
      </p>
      {Object.keys(AREAS).map((area) => (
        <div key={area}>
          <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted">{AREAS[area]}</p>
          <div className="divide-y divide-border rounded-xl border border-border">
            {PERMISSIONS.filter((p) => p.startsWith(area + ":")).map((p) => {
              const locked = custom && !can(p) && !wasHad.has(p); // nobody can give access they do not have
              return (
                <label key={p} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
                  <span>{ACTION[p.split(":")[1]!] ?? p}{custom && !template.includes(p) && picked.has(p) && <span className="ml-2 text-xs text-brand">added</span>}{custom && template.includes(p) && !picked.has(p) && <span className="ml-2 text-xs text-warning">removed</span>}{locked && <span className="ml-2 text-xs text-muted">you don&apos;t have this</span>}</span>
                  <input type="checkbox" checked={shown.has(p)} disabled={!custom || locked} onChange={() => toggle(p)} className="size-5 accent-[var(--color-brand)]" />
                </label>
              );
            })}
          </div>
        </div>
      ))}
      <Button full size="lg" disabled={!changed || (custom && picked.size === 0) || save.isPending}
        onClick={() => save.mutate(undefined as never, { onSuccess: () => { toast("Access saved"); onDone(); }, onError: (e) => toast(e instanceof ApiError ? e.message : "Could not save", { tone: "error" }) })}>Save access</Button>
    </div>
  );
}
