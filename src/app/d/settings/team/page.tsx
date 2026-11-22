"use client";
import { useState } from "react";
import { Copy, UserPlus } from "lucide-react";
import { useMembers, useRoles, useTeamMutation, type Member } from "@/features/team/hooks";
import { api, errText } from "@/features/settings/desktop/kit";
import { ApiError } from "@/shared/api-client";
import { shortDate } from "@/shared/dates";
import { useMe } from "@/shared/use-me";
import { DField, DInput, DSelect } from "@/ui/desktop/controls";
import { DataTable, Modal, PageHeader, Panel, StatusPill } from "@/ui/desktop/page";
import { toast } from "@/ui/mobile/toast";
import { Button } from "@/ui/primitives/button";

export default function TeamSettings() {
  const { data, isLoading, error } = useMembers();
  const { data: roles } = useRoles();
  const { data: me } = useMe();
  const [inviting, setInviting] = useState(false);
  const denied = error instanceof ApiError && error.status === 403;
  const update = useTeamMutation((v: { id: string; roleId?: string; status?: "ACTIVE" | "DISABLED" }) => api.patch(`/api/v1/members/${v.id}`, { roleId: v.roleId, status: v.status }));
  const go = (v: { id: string; roleId?: string; status?: "ACTIVE" | "DISABLED" }, msg: string) => update.mutate(v, { onSuccess: () => toast(msg), onError: (e) => toast(errText(e), { tone: "error" }) });

  if (denied) return (<><PageHeader title="Team" /><p className="rounded-lg border border-border bg-surface px-4 py-3 text-sm text-muted">Only the business owner can manage the team.</p></>);
  return (
    <>
      <PageHeader title="Team" description="Who can sign in, and what role they have." actions={<Button size="sm" onClick={() => setInviting(true)}><UserPlus size={16} />Invite someone</Button>} />
      <Panel title="People">
        <DataTable rows={data?.members} loading={isLoading} empty="No one yet."
          columns={[
            { key: "n", header: "Name", cell: (m: Member) => <div><p className="font-medium">{m.user.name}{m.user.id === me?.user.id && <span className="ml-2 rounded-full bg-brand-soft px-2 py-0.5 text-xs font-semibold text-brand">You</span>}</p><p className="text-xs text-muted">{m.user.email ?? m.user.phone}</p></div> },
            { key: "r", header: "Role", cell: (m: Member) => m.user.id === me?.user.id || m.role.name === "Owner"
              ? m.role.name
              : <DSelect className="h-9 w-44" value={m.role.id} disabled={update.isPending} onChange={(e) => go({ id: m.id, roleId: e.target.value }, "Role changed")} aria-label={`Role for ${m.user.name}`}>{roles?.filter((r) => r.name !== "Owner").map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</DSelect> },
            { key: "s", header: "Access", cell: (m: Member) => <StatusPill status={m.status === "DISABLED" ? "DISABLED" : "ACTIVE"} /> },
            { key: "a", header: "", align: "right", cell: (m: Member) => m.user.id === me?.user.id ? null : (
              <Button size="sm" variant="outline" disabled={update.isPending} onClick={() => go({ id: m.id, status: m.status === "DISABLED" ? "ACTIVE" : "DISABLED" }, m.status === "DISABLED" ? "Access restored" : "Access turned off")}>{m.status === "DISABLED" ? "Turn on" : "Turn off"}</Button>) },
          ]} />
      </Panel>
      {!!data?.pendingInvites.length && (
        <Panel title="Waiting to join" className="mt-6">
          <DataTable rows={data.pendingInvites} columns={[
            { key: "c", header: "Invited", cell: (i) => i.email ?? i.phone ?? "Invite" },
            { key: "r", header: "Role", cell: (i) => i.role.name },
            { key: "e", header: "Expires", cell: (i) => <span className="text-muted">{shortDate(i.expiresAt)}</span> },
          ]} />
        </Panel>
      )}
      {inviting && <InviteDialog onClose={() => setInviting(false)} />}
    </>
  );
}

function InviteDialog({ onClose }: { onClose: () => void }) {
  const { data: roles } = useRoles();
  const [contact, setContact] = useState("");
  const [roleId, setRoleId] = useState("");
  const [link, setLink] = useState<string | null>(null);
  const isEmail = contact.includes("@");
  const m = useTeamMutation(() => api.post<{ url: string }>("/api/v1/invites", { ...(isEmail ? { email: contact.trim() } : { phone: contact.trim() }), roleId }));
  const full = link ? `${window.location.origin}${link}` : "";
  return (
    <Modal open onClose={onClose} title={link ? "Invite ready" : "Invite someone"} width="max-w-md">
      {link ? (
        <div className="space-y-4">
          <p className="text-sm text-muted">Send this link to {contact}. It works once and expires in 7 days. <b className="text-ink">It is shown only now.</b></p>
          <div className="flex items-center gap-2"><input readOnly value={full} className="h-10 min-w-0 flex-1 rounded-lg border border-border bg-surface px-3 text-sm" onFocus={(e) => e.currentTarget.select()} />
            <Button size="sm" onClick={async () => { await navigator.clipboard.writeText(full); toast("Link copied"); }}><Copy size={15} />Copy</Button></div>
          <div className="flex justify-end"><Button size="sm" variant="outline" onClick={onClose}>Done</Button></div>
        </div>
      ) : (
        <div className="space-y-4">
          <DField label="Email or phone"><DInput value={contact} onChange={(e) => setContact(e.target.value)} autoFocus /></DField>
          <DField label="Role"><DSelect value={roleId} onChange={(e) => setRoleId(e.target.value)}><option value="">Choose a role…</option>{roles?.filter((r) => r.name !== "Owner").map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</DSelect></DField>
          <div className="flex justify-end gap-2"><Button size="sm" variant="ghost" onClick={onClose}>Cancel</Button>
            <Button size="sm" disabled={contact.trim().length < 5 || !roleId || m.isPending} onClick={() => m.mutate(undefined as never, { onSuccess: (r) => setLink((r as { url: string }).url), onError: (e) => toast(errText(e, "Failed"), { tone: "error" }) })}>Create invite</Button></div>
        </div>
      )}
    </Modal>
  );
}
