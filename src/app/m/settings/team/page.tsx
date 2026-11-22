"use client";
import { useState } from "react";
import { Plus } from "lucide-react";
import { useMembers, useRoles, useTeamMutation, type Member } from "@/features/team/hooks";
import { api, ApiError } from "@/shared/api-client";
import { useMe } from "@/shared/use-me";
import { AppBar } from "@/ui/mobile/app-bar";
import { Avatar, Badge, EmptyState, ListSkeleton, Row, Section } from "@/ui/mobile/list";
import { toast } from "@/ui/mobile/toast";
import { Button } from "@/ui/primitives/button";
import { Chip } from "@/ui/primitives/chip";
import { Field, Input } from "@/ui/primitives/input";
import { Sheet } from "@/ui/primitives/sheet";

/** Team: who can sign in, with which role. Invite by email or phone; the invite link is shown once. */
export default function TeamPage() {
  const { data, isLoading, error } = useMembers();
  const { data: me } = useMe();
  const [inviting, setInviting] = useState(false);
  const [editing, setEditing] = useState<Member | null>(null);
  const denied = error instanceof ApiError && error.status === 403;
  return (
    <>
      <AppBar back title="Team" action={!denied && <button aria-label="Invite" onClick={() => setInviting(true)} className="grid size-11 place-items-center rounded-full text-brand active:bg-surface"><Plus size={26} /></button>} />
      <main className="space-y-6 pb-8">
        {denied ? <EmptyState title="Owner only" hint="Only the business owner can manage the team." /> : isLoading ? <ListSkeleton /> : (
          <>
            <Section title="People">
              {data?.members.map((m) => (
                <Row key={m.id} onClick={() => m.user.id !== me?.user.id && setEditing(m)} chevron={m.user.id !== me?.user.id} leading={<Avatar name={m.user.name} />} title={m.user.name}
                  subtitle={m.user.email ?? m.user.phone ?? undefined} trailing={m.status === "DISABLED" ? <Badge tone="danger">Off</Badge> : <Badge tone="brand">{m.role.name}</Badge>} />
              ))}
            </Section>
            {!!data?.pendingInvites.length && (
              <Section title="Waiting to join">
                {data.pendingInvites.map((i) => <Row key={i.id} chevron={false} title={i.email ?? i.phone ?? "Invite"} subtitle={`${i.role.name} · expires ${new Date(i.expiresAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}`} />)}
              </Section>
            )}
          </>
        )}
      </main>
      {inviting && <InviteSheet onClose={() => setInviting(false)} />}
      {editing && <MemberSheet key={editing.id} member={editing} onClose={() => setEditing(null)} />}
    </>
  );
}

function InviteSheet({ onClose }: { onClose: () => void }) {
  const { data: roles } = useRoles();
  const [contact, setContact] = useState("");
  const [roleId, setRoleId] = useState("");
  const [link, setLink] = useState<string | null>(null);
  const isEmail = contact.includes("@");
  const m = useTeamMutation(() => api.post<{ url: string }>("/api/v1/invites", { ...(isEmail ? { email: contact.trim() } : { phone: contact.trim() }), roleId }));
  const full = link ? `${window.location.origin}${link}` : "";
  return (
    <Sheet open onClose={onClose} title={link ? "Invite ready" : "Invite someone"}>
      {link ? (
        <div className="space-y-4">
          <p className="text-sm text-muted">Send this link to {contact}. It works once and expires in 7 days. It is shown only now.</p>
          <p className="break-all rounded-xl bg-surface p-3 text-sm">{full}</p>
          <Button full size="lg" onClick={async () => { if (navigator.share) { try { await navigator.share({ url: full, title: "Join on Easerp" }); } catch { /* cancelled */ } } else { await navigator.clipboard.writeText(full); toast("Link copied"); } }}>Share link</Button>
          <button className="w-full py-2 text-sm font-semibold text-muted" onClick={onClose}>Done</button>
        </div>
      ) : (
        <div className="space-y-5">
          <Field label="Email or phone"><Input value={contact} onChange={(e) => setContact(e.target.value)} autoFocus inputMode="email" /></Field>
          <div><p className="mb-2 text-sm font-medium text-muted">Role</p><div className="flex flex-wrap gap-2">{roles?.filter((r) => r.name !== "Owner").map((r) => <Chip key={r.id} active={roleId === r.id} onClick={() => setRoleId(r.id)}>{r.name}</Chip>)}</div></div>
          <Button full size="lg" disabled={contact.trim().length < 5 || !roleId || m.isPending}
            onClick={() => m.mutate(undefined as never, { onSuccess: (r) => setLink((r as { url: string }).url), onError: (e) => toast(e instanceof ApiError ? e.message : "Failed", { tone: "error" }) })}>Create invite</Button>
        </div>
      )}
    </Sheet>
  );
}

function MemberSheet({ member, onClose }: { member: Member; onClose: () => void }) {
  const { data: roles } = useRoles();
  const [roleId, setRoleId] = useState(member.role.id);
  const disabled = member.status === "DISABLED";
  const m = useTeamMutation((patch: { roleId?: string; status?: "ACTIVE" | "DISABLED" }) => api.patch(`/api/v1/members/${member.id}`, patch));
  const go = (patch: { roleId?: string; status?: "ACTIVE" | "DISABLED" }, msg: string) => m.mutate(patch, { onSuccess: () => { toast(msg); onClose(); }, onError: (e) => toast(e instanceof ApiError ? e.message : "Failed", { tone: "error" }) });
  return (
    <Sheet open onClose={onClose} title={member.user.name}>
      <div className="space-y-5">
        <div><p className="mb-2 text-sm font-medium text-muted">Role</p><div className="flex flex-wrap gap-2">{roles?.map((r) => <Chip key={r.id} active={roleId === r.id} onClick={() => setRoleId(r.id)}>{r.name}</Chip>)}</div></div>
        <Button full size="lg" disabled={roleId === member.role.id || m.isPending} onClick={() => go({ roleId }, "Role changed")}>Save role</Button>
        <Button full variant={disabled ? "soft" : "outline"} disabled={m.isPending} onClick={() => go({ status: disabled ? "ACTIVE" : "DISABLED" }, disabled ? "Access restored" : "Access turned off")}>{disabled ? "Turn access back on" : "Turn off access"}</Button>
      </div>
    </Sheet>
  );
}
