"use client";
import { use, useState } from "react";
import { Plus, UserPlus, Users } from "lucide-react";
import { contactBody, errMsg, isDenied, useAddFirmMember, useClientPeople, useDeleteFirmInvite, useFirmTeam, useInviteToFirm, useUpdateFirmMember } from "@/features/firms/hooks";
import type { FirmTeam, FirmTeamMember } from "@/features/firms/types";
import { openShare } from "@/features/share/store";
import { useMe } from "@/shared/use-me";
import { AppBar } from "@/ui/mobile/app-bar";
import { Avatar, Badge, EmptyState, ListSkeleton, Row, Section } from "@/ui/mobile/list";
import { toast } from "@/ui/mobile/toast";
import { Button } from "@/ui/primitives/button";
import { Chip } from "@/ui/primitives/chip";
import { Field, Input } from "@/ui/primitives/input";
import { Sheet } from "@/ui/primitives/sheet";

type Mode = null | "menu" | "existing" | "invite";

/** One firm's team, managed by the primary firm's owner: change roles, turn access off, add from other firms, invite new people. */
export default function FirmTeamPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data, isLoading, error } = useFirmTeam(id);
  const delInvite = useDeleteFirmInvite(id);
  const { data: me } = useMe();
  const [mode, setMode] = useState<Mode>(null);
  const [editing, setEditing] = useState<FirmTeamMember | null>(null);
  const denied = isDenied(error);
  return (
    <>
      <AppBar back title={data ? `${data.firm.name} team` : "Team"} action={data && <button aria-label="Add people" onClick={() => setMode("menu")} className="grid size-11 place-items-center rounded-full text-brand active:bg-surface"><Plus size={26} /></button>} />
      <main className="space-y-6 pb-8">
        {denied ? <EmptyState title="Owner only" hint="Only the owner of your primary firm can manage a firm's team." /> : error ? <EmptyState title="Could not open this firm" hint={errMsg(error)} /> : isLoading || !data ? <ListSkeleton /> : (
          <>
            <Section title="People">
              {data.members.map((m) => (
                <Row key={m.id} onClick={m.user.id === me?.user.id ? undefined : () => setEditing(m)} chevron={m.user.id !== me?.user.id} leading={<Avatar name={m.user.name} />}
                  title={m.user.id === me?.user.id ? `${m.user.name} (you)` : m.user.name} subtitle={m.user.email ?? m.user.phone ?? undefined}
                  trailing={m.status === "DISABLED" ? <Badge tone="danger">Off</Badge> : <Badge tone="brand">{m.role.name}</Badge>} />
              ))}
            </Section>
            {!!data.pendingInvites.length && (
              <Section title="Waiting to join">
                {data.pendingInvites.map((i) => <Row key={i.id} chevron={false} title={i.email ?? i.phone ?? "Invite"} subtitle={`${i.role.name} · expires ${new Date(i.expiresAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}`} trailing={<button onClick={() => delInvite.mutate(i.id, { onSuccess: () => toast("Invite deleted"), onError: (e) => toast(errMsg(e), { tone: "error" }) })} disabled={delInvite.isPending} className="rounded-lg px-2 py-1 text-xs font-semibold text-danger active:bg-surface">Delete</button>} />)}
              </Section>
            )}
          </>
        )}
      </main>
      {data && (
        <>
          <MenuSheet open={mode === "menu"} onClose={() => setMode(null)} onPick={setMode} />
          {mode === "existing" && <ExistingSheet team={data} onClose={() => setMode(null)} />}
          {mode === "invite" && <InviteSheet team={data} onClose={() => setMode(null)} />}
          {editing && <MemberSheet key={editing.id} team={data} member={editing} onClose={() => setEditing(null)} />}
        </>
      )}
    </>
  );
}

function MenuSheet({ open, onClose, onPick }: { open: boolean; onClose: () => void; onPick: (m: Mode) => void }) {
  return (
    <Sheet open={open} onClose={onClose} title="Add people">
      <div className="space-y-3">
        <button onClick={() => onPick("existing")} className="flex w-full items-center gap-4 rounded-card border border-border p-4 text-left active:bg-surface"><span className="grid size-12 place-items-center rounded-xl bg-brand-soft text-brand"><Users /></span><span><span className="block font-semibold">From your other firms</span><span className="block text-sm text-muted">Someone who already works in another of your firms</span></span></button>
        <button onClick={() => onPick("invite")} className="flex w-full items-center gap-4 rounded-card border border-border p-4 text-left active:bg-surface"><span className="grid size-12 place-items-center rounded-xl bg-brand-soft text-brand"><UserPlus /></span><span><span className="block font-semibold">Invite someone new</span><span className="block text-sm text-muted">By email or phone, with a one-time link</span></span></button>
      </div>
    </Sheet>
  );
}

const roleChips = (roles: FirmTeam["roles"], value: string, set: (v: string) => void, includeOwner = false) => (
  <div className="flex flex-wrap gap-2">{roles.filter((r) => includeOwner || r.name !== "Owner").map((r) => <Chip key={r.id} active={value === r.id} onClick={() => set(r.id)}>{r.name}</Chip>)}</div>
);

function ExistingSheet({ team, onClose }: { team: FirmTeam; onClose: () => void }) {
  const { data: people, isLoading } = useClientPeople();
  const add = useAddFirmMember(team.firm.id);
  const [userId, setUserId] = useState("");
  const [roleId, setRoleId] = useState("");
  const here = new Set(team.members.filter((m) => m.status === "ACTIVE").map((m) => m.user.id));
  const options = (people ?? []).filter((p) => !here.has(p.user.id));
  return (
    <Sheet open onClose={onClose} title={`Add to ${team.firm.name}`}>
      <div className="space-y-5">
        {isLoading ? <p className="text-sm text-muted">Loading…</p> : options.length === 0 ? <p className="rounded-xl bg-surface px-4 py-3 text-sm text-muted">Everyone from your other firms is already here. Invite someone new instead.</p> : (
          <div className="max-h-56 divide-y divide-border overflow-y-auto rounded-xl border border-border">
            {options.map((p) => (
              <button key={p.user.id} onClick={() => setUserId(p.user.id)} className={`flex w-full items-center gap-3 px-4 py-3 text-left ${userId === p.user.id ? "bg-brand-soft" : ""}`}>
                <Avatar name={p.user.name} /><span className="min-w-0 flex-1"><span className="block truncate font-medium">{p.user.name}</span><span className="block truncate text-xs text-muted">{p.firms.map((f) => `${f.name} (${f.role})`).join(", ")}</span></span>
              </button>
            ))}
          </div>
        )}
        {options.length > 0 && <div><p className="mb-2 text-sm font-medium text-muted">Role in {team.firm.name}</p>{roleChips(team.roles, roleId, setRoleId, true)}</div>}
        <Button full size="lg" disabled={!userId || !roleId || add.isPending}
          onClick={() => add.mutate({ userId, roleId }, { onSuccess: () => { toast("Added to this firm"); onClose(); }, onError: (e) => toast(errMsg(e), { tone: "error" }) })}>Add to firm</Button>
      </div>
    </Sheet>
  );
}

function InviteSheet({ team, onClose }: { team: FirmTeam; onClose: () => void }) {
  const invite = useInviteToFirm(team.firm.id);
  const [contact, setContact] = useState("");
  const [roleId, setRoleId] = useState("");
  const [link, setLink] = useState<string | null>(null);
  const full = link ? `${window.location.origin}${link}` : "";
  return (
    <Sheet open onClose={onClose} title={link ? "Invite ready" : `Invite to ${team.firm.name}`}>
      {link ? (
        <div className="space-y-4">
          <p className="text-sm text-muted">Send this link to {contact}. It works once and expires in 7 days. It is shown only now.</p>
          <p className="break-all rounded-xl bg-surface p-3 text-sm">{full}</p>
          <Button full size="lg" onClick={() => { openShare({ title: "invite", text: `Join ${team.firm.name} on Easerp: ${full}`, url: full, subject: `Join ${team.firm.name} on Easerp` }); onClose(); }}>Share link</Button>
          <button className="w-full py-2 text-sm font-semibold text-muted" onClick={onClose}>Done</button>
        </div>
      ) : (
        <div className="space-y-5">
          <Field label="Email or phone"><Input value={contact} onChange={(e) => setContact(e.target.value)} inputMode="email" autoFocus /></Field>
          <div><p className="mb-2 text-sm font-medium text-muted">Role</p>{roleChips(team.roles, roleId, setRoleId)}</div>
          <Button full size="lg" disabled={contact.trim().length < 5 || !roleId || invite.isPending}
            onClick={() => invite.mutate({ ...contactBody(contact), roleId }, { onSuccess: (r) => setLink(r.url), onError: (e) => toast(errMsg(e), { tone: "error" }) })}>Create invite</Button>
        </div>
      )}
    </Sheet>
  );
}

function MemberSheet({ team, member, onClose }: { team: FirmTeam; member: FirmTeamMember; onClose: () => void }) {
  const update = useUpdateFirmMember(team.firm.id);
  const [roleId, setRoleId] = useState(member.role.id);
  const off = member.status === "DISABLED";
  const go = (patch: { roleId?: string; status?: "ACTIVE" | "DISABLED" }, msg: string) =>
    update.mutate({ memberId: member.id, ...patch }, { onSuccess: () => { toast(msg); onClose(); }, onError: (e) => toast(errMsg(e), { tone: "error" }) });
  return (
    <Sheet open onClose={onClose} title={member.user.name}>
      <div className="space-y-5">
        <div><p className="mb-2 text-sm font-medium text-muted">Role in {team.firm.name}</p>{roleChips(team.roles, roleId, setRoleId, true)}</div>
        <Button full size="lg" disabled={roleId === member.role.id || update.isPending} onClick={() => go({ roleId }, "Role changed")}>Save role</Button>
        <Button full variant={off ? "soft" : "outline"} disabled={update.isPending} onClick={() => go({ status: off ? "ACTIVE" : "DISABLED" }, off ? "Access restored" : "Access turned off")}>{off ? "Turn access back on" : "Turn off access"}</Button>
      </div>
    </Sheet>
  );
}
