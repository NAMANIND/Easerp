"use client";
import Link from "next/link";
import { use, useState } from "react";
import { ChevronLeft, UserPlus, Users } from "lucide-react";
import { AddExistingDialog, InviteToFirmDialog } from "@/features/firms/desktop/dialogs";
import { errMsg, isDenied, useDeleteFirmInvite, useFirmTeam, useUpdateFirmMember } from "@/features/firms/hooks";
import type { FirmTeamMember } from "@/features/firms/types";
import { shortDate } from "@/shared/dates";
import { useMe } from "@/shared/use-me";
import { DSelect } from "@/ui/desktop/controls";
import { DataTable, PageHeader, Panel, StatusPill } from "@/ui/desktop/page";
import { toast } from "@/ui/mobile/toast";
import { Button } from "@/ui/primitives/button";

/** One firm's team, managed by the primary firm's owner. */
export default function FirmTeamPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data, isLoading, error } = useFirmTeam(id);
  const delInvite = useDeleteFirmInvite(id);
  const { data: me } = useMe();
  const update = useUpdateFirmMember(id);
  const [dialog, setDialog] = useState<null | "existing" | "invite">(null);
  const back = <Link href="/settings/firms" className="mb-3 inline-flex items-center gap-1 text-sm text-muted hover:text-ink"><ChevronLeft size={16} />Firms</Link>;
  const go = (memberId: string, patch: { roleId?: string; status?: "ACTIVE" | "DISABLED" }, msg: string) =>
    update.mutate({ memberId, ...patch }, { onSuccess: () => toast(msg), onError: (e) => toast(errMsg(e), { tone: "error" }) });

  if (isDenied(error)) return (<>{back}<PageHeader title="Team" /><p className="rounded-lg border border-border bg-surface px-4 py-3 text-sm text-muted">Only the owner of your primary firm can manage a firm&apos;s team.</p></>);
  if (error) return (<>{back}<PageHeader title="Team" /><p className="rounded-lg border border-border bg-surface px-4 py-3 text-sm text-danger">{errMsg(error, "Could not open this firm")}</p></>);
  return (
    <>
      {back}
      <PageHeader title={data ? `${data.firm.name}: team` : "Team"} description="Who can sign in to this firm, and what role they have there."
        actions={data && <>
          <Button size="sm" variant="outline" onClick={() => setDialog("existing")}><Users size={16} />Add from your other firms</Button>
          <Button size="sm" onClick={() => setDialog("invite")}><UserPlus size={16} />Invite someone new</Button>
        </>} />
      <Panel title="People">
        <DataTable rows={data?.members} loading={isLoading} empty="No one yet."
          columns={[
            { key: "n", header: "Name", cell: (m: FirmTeamMember) => <div><p className="font-medium">{m.user.name}{m.user.id === me?.user.id && <span className="ml-2 rounded-full bg-brand-soft px-2 py-0.5 text-xs font-semibold text-brand">You</span>}</p><p className="text-xs text-muted">{m.user.email ?? m.user.phone}</p></div> },
            { key: "r", header: "Role", cell: (m) => m.user.id === me?.user.id ? m.role.name
              : <DSelect className="h-9 w-44" value={m.role.id} disabled={update.isPending} onChange={(e) => go(m.id, { roleId: e.target.value }, "Role changed")} aria-label={`Role for ${m.user.name}`}>{data?.roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</DSelect> },
            { key: "s", header: "Access", cell: (m) => <StatusPill status={m.status === "DISABLED" ? "DISABLED" : "ACTIVE"} /> },
            { key: "a", header: "", align: "right", cell: (m) => m.user.id === me?.user.id ? null : (
              <Button size="sm" variant="outline" disabled={update.isPending} onClick={() => go(m.id, { status: m.status === "DISABLED" ? "ACTIVE" : "DISABLED" }, m.status === "DISABLED" ? "Access restored" : "Access turned off")}>{m.status === "DISABLED" ? "Turn on" : "Turn off"}</Button>
            ) },
          ]} />
      </Panel>
      {!!data?.pendingInvites.length && (
        <Panel title="Waiting to join" className="mt-6">
          <DataTable rows={data.pendingInvites} columns={[
            { key: "c", header: "Invited", cell: (i) => i.email ?? i.phone ?? "Invite" },
            { key: "r", header: "Role", cell: (i) => i.role.name },
            { key: "e", header: "Expires", cell: (i) => <span className="text-muted">{shortDate(i.expiresAt)}</span> },
            { key: "d", header: "", align: "right", cell: (i) => <Button size="sm" variant="dangerOutline" disabled={delInvite.isPending} onClick={() => delInvite.mutate(i.id, { onSuccess: () => toast("Invite deleted"), onError: (e) => toast(errMsg(e), { tone: "error" }) })}>Delete</Button> },
          ]} />
        </Panel>
      )}
      {data && dialog === "existing" && <AddExistingDialog team={data} onClose={() => setDialog(null)} />}
      {data && dialog === "invite" && <InviteToFirmDialog team={data} onClose={() => setDialog(null)} />}
    </>
  );
}
