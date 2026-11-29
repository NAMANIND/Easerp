"use client";
import { useState } from "react";
import { UserPlus } from "lucide-react";
import { useOrgMembers, useOrgMutation, type OrgDetail, type OwnerInvite } from "@/features/admin/orgs-hooks";
import { api, ApiError } from "@/shared/api-client";
import { Button } from "@/ui/primitives/button";
import { DField, DInput } from "@/ui/desktop/controls";
import { InviteLink } from "@/ui/admin/invite-link";
import { DataTable, Modal, Panel, StatusPill, relTime } from "@/ui/desktop/page";
import { toast } from "@/ui/mobile/toast";
import { ResetPasswordDialog } from "@/features/team/reset-password";

export function UsersTab({ org }: { org: OrgDetail }) {
  const { data, isLoading } = useOrgMembers(org.id);
  const [open, setOpen] = useState(false);
  const [contact, setContact] = useState("");
  const [invite, setInvite] = useState<OwnerInvite | null>(null);
  const [resetting, setResetting] = useState<{ id: string; name: string } | null>(null);
  const del = useOrgMutation((inviteId: string) => api.delete(`/api/admin/orgs/${org.id}/invites/${inviteId}`));
  const isEmail = contact.includes("@");
  const m = useOrgMutation(() => api.post<OwnerInvite>(`/api/admin/orgs/${org.id}/invites`, isEmail ? { email: contact.trim() } : { phone: contact.trim() }));
  const close = () => { setOpen(false); setContact(""); setInvite(null); };
  return (
    <div className="space-y-6">
      <Panel title="People" action={<Button size="sm" variant="outline" onClick={() => setOpen(true)}><UserPlus size={16} />Issue new Owner invite</Button>}>
        <DataTable rows={data?.members} loading={isLoading} empty="No one has joined yet."
          columns={[
            { key: "name", header: "Name", cell: (x) => <span className="font-medium">{x.user.name}</span> },
            { key: "contact", header: "Contact", cell: (x) => <span className="text-muted">{x.user.email ?? x.user.phone}</span> },
            { key: "role", header: "Role", cell: (x) => x.role.name },
            { key: "status", header: "Status", cell: (x) => <StatusPill status={x.status} /> },
            { key: "pw", header: "", align: "right", cell: (x) => <Button size="sm" variant="outline" onClick={() => setResetting({ id: x.user.id, name: x.user.name })}>Reset password</Button> },
          ]} />
      </Panel>
      {!!data?.pendingInvites.length && (
        <Panel title="Waiting to join">
          <DataTable rows={data.pendingInvites} columns={[
            { key: "to", header: "Invited", cell: (i) => i.email ?? i.phone },
            { key: "role", header: "Role", cell: (i) => i.role.name },
            { key: "exp", header: "Expires", cell: (i) => <span className="text-muted">{relTime(i.expiresAt)}</span> },
            { key: "d", header: "", align: "right", cell: (i) => <Button size="sm" variant="dangerOutline" disabled={del.isPending} onClick={() => del.mutate(i.id, { onSuccess: () => toast("Invite deleted"), onError: (e) => toast(e instanceof ApiError ? e.message : "Could not delete", { tone: "error" }) })}>Delete</Button> },
          ]} />
        </Panel>
      )}
      {resetting && <ResetPasswordDialog name={resetting.name} onClose={() => setResetting(null)} run={(password) => api.post(`/api/admin/orgs/${org.id}/members/${resetting.id}/password`, { password })} />}
      <Modal open={open} onClose={close} title="Issue an Owner invite" width="max-w-md">
        {invite ? (
          <div className="space-y-4"><InviteLink url={invite.url} expiresInDays={invite.expiresInDays} who={contact} /><div className="flex justify-end"><Button size="sm" onClick={close}>Done</Button></div></div>
        ) : (
          <div className="space-y-4">
            <DField label="Email or phone" hint="Earlier invites stay valid until used or expired."><DInput value={contact} onChange={(e) => setContact(e.target.value)} autoFocus /></DField>
            <div className="flex justify-end gap-2"><Button variant="outline" size="sm" onClick={close}>Cancel</Button>
              <Button size="sm" disabled={contact.trim().length < 5 || m.isPending} onClick={() => m.mutate(undefined as never, { onSuccess: (r) => setInvite(r as OwnerInvite), onError: (e) => toast(e instanceof ApiError ? e.message : "Failed", { tone: "error" }) })}>Create invite</Button></div>
          </div>
        )}
      </Modal>
    </div>
  );
}
