"use client";
import { useState } from "react";
import { Plus } from "lucide-react";
import { CustomAccess } from "@/features/team/custom-access";
import { ResetPasswordSheet } from "@/features/team/reset-password";
import { useDeleteInvite, useMembers, useRoles, useTeamMutation, type Member } from "@/features/team/hooks";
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
  const del = useDeleteInvite();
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
                {data.pendingInvites.map((i) => <Row key={i.id} chevron={false} title={i.email ?? i.phone ?? "Invite"} subtitle={`${i.role.name} · expires ${new Date(i.expiresAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}`} trailing={<button onClick={() => del.mutate(i.id, { onSuccess: () => toast("Invite deleted"), onError: (e) => toast(e instanceof ApiError ? e.message : "Could not delete", { tone: "error" }) })} disabled={del.isPending} className="rounded-lg px-2 py-1 text-xs font-semibold text-danger active:bg-surface">Delete</button>} />)}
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
  const [linkExisting, setLinkExisting] = useState(false);
  const [mode, setMode] = useState<"link" | "login">("link");
  const [name, setName] = useState("");
  const [pw, setPw] = useState("");
  const [made, setMade] = useState<{ existing: boolean } | null>(null);
  const isEmail = contact.includes("@");
  const m = useTeamMutation(() => api.post<{ created: boolean; existing: boolean; url: string | null }>("/api/v1/invites", { ...(isEmail ? { email: contact.trim() } : { phone: contact.trim() }), roleId, ...(mode === "login" ? { name: name.trim(), password: pw } : {}) }));
  const full = link ? `${window.location.origin}${link}` : "";
  const loginIncomplete = mode === "login" && (!name.trim() || pw.length < 8);
  return (
    <Sheet open onClose={onClose} title={made ? "Login created" : link ? "Invite ready" : "Add someone"}>
      {made ? (
        <div className="space-y-4">
          <p className="text-sm text-muted">{made.existing ? `${contact} already had a login, so they are added to your team with their existing password.` : `${contact} can sign in now with the password you set. Tell them the password yourself; it is not shown again.`}</p>
          <Button full size="lg" onClick={onClose}>Done</Button>
        </div>
      ) : link ? (
        <div className="space-y-4">
          <p className="text-sm text-muted">Send this link to {contact}. It works once and expires in 7 days. It is shown only now.</p>
          {linkExisting && <p className="rounded-xl bg-brand-soft px-3 py-2 text-sm text-brand">They already have an Easerp login, so no password is set here. They open the link and sign in with the password they already have.</p>}
          <p className="break-all rounded-xl bg-surface p-3 text-sm">{full}</p>
          <Button full size="lg" onClick={async () => { if (navigator.share) { try { await navigator.share({ url: full, title: "Join on Easerp" }); } catch { /* cancelled */ } } else { await navigator.clipboard.writeText(full); toast("Link copied"); } }}>Share link</Button>
          <button className="w-full py-2 text-sm font-semibold text-muted" onClick={onClose}>Done</button>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="flex gap-2"><Chip active={mode === "link"} onClick={() => setMode("link")}>Send a link</Chip><Chip active={mode === "login"} onClick={() => setMode("login")}>Create login now</Chip></div>
          <p className="-mt-2 text-xs text-muted">{mode === "link" ? "You get a one-time link to send. They choose their own password." : "You set their name and password here. They can sign in straight away. If they already have an Easerp login, you get a link instead and no password is set."}</p>
          {mode === "login" && <Field label="Their name"><Input value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" /></Field>}
          <Field label="Email or phone"><Input value={contact} onChange={(e) => setContact(e.target.value)} autoFocus inputMode="email" /></Field>
          {mode === "login" && <Field label="Password (at least 8 characters)"><Input type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" /></Field>}
          <div><p className="mb-2 text-sm font-medium text-muted">Role</p><div className="flex flex-wrap gap-2">{roles?.filter((r) => r.name !== "Owner").map((r) => <Chip key={r.id} active={roleId === r.id} onClick={() => setRoleId(r.id)}>{r.name}</Chip>)}</div></div>
          <Button full size="lg" disabled={contact.trim().length < 5 || !roleId || loginIncomplete || m.isPending}
            onClick={() => m.mutate(undefined as never, { onSuccess: (r) => { const x = r as { created: boolean; existing: boolean; url: string }; if (x.created) setMade({ existing: x.existing }); else { setLinkExisting(x.existing); setLink(x.url); } }, onError: (e) => toast(e instanceof ApiError ? e.message : "Failed", { tone: "error" }) })}>{mode === "login" ? "Create login" : "Create invite"}</Button>
        </div>
      )}
    </Sheet>
  );
}

function CustomAccessSheet({ member, onClose }: { member: Member; onClose: () => void }) {
  return <Sheet open onClose={onClose} title={`Access: ${member.user.name}`}><CustomAccess member={member} onDone={onClose} /></Sheet>;
}

function MemberSheet({ member, onClose }: { member: Member; onClose: () => void }) {
  const { data: roles } = useRoles();
  const [roleId, setRoleId] = useState(member.role.id);
  const disabled = member.status === "DISABLED";
  const [resetting, setResetting] = useState(false);
  const [access, setAccess] = useState(false);
  const m = useTeamMutation((patch: { roleId?: string; status?: "ACTIVE" | "DISABLED" }) => api.patch(`/api/v1/members/${member.id}`, patch));
  const go = (patch: { roleId?: string; status?: "ACTIVE" | "DISABLED" }, msg: string) => m.mutate(patch, { onSuccess: () => { toast(msg); onClose(); }, onError: (e) => toast(e instanceof ApiError ? e.message : "Failed", { tone: "error" }) });
  return (
    <>
    <Sheet open onClose={onClose} title={member.user.name}>
      <div className="space-y-5">
        <div><p className="mb-2 text-sm font-medium text-muted">Role</p><div className="flex flex-wrap gap-2">{roles?.filter((r) => r.name !== "Owner" || member.role.name === "Owner").map((r) => <Chip key={r.id} active={roleId === r.id} onClick={() => setRoleId(r.id)}>{r.name}</Chip>)}</div></div>
        <Button full size="lg" disabled={roleId === member.role.id || m.isPending} onClick={() => go({ roleId }, "Role changed")}>Save role</Button>
        {member.role.name !== "Owner" && <Button full variant="outline" onClick={() => setAccess(true)}>{member.customAccess ? "Access: custom" : "Access"}</Button>}
        {member.inOtherBusiness
          ? <p className="rounded-xl bg-surface px-4 py-3 text-sm text-muted">{member.user.name} also uses Easerp in another business, so only they or Easerp support can change their password.</p>
          : <Button full variant="outline" onClick={() => setResetting(true)}>Reset password</Button>}
        <Button full variant={disabled ? "soft" : "outline"} disabled={m.isPending} onClick={() => go({ status: disabled ? "ACTIVE" : "DISABLED" }, disabled ? "Access restored" : "Access turned off")}>{disabled ? "Turn access back on" : "Turn off access"}</Button>
      </div>
    </Sheet>
    {access && <CustomAccessSheet member={member} onClose={() => setAccess(false)} />}
    {resetting && <ResetPasswordSheet name={member.user.name} onClose={() => setResetting(false)} run={(password) => api.post(`/api/v1/members/${member.id}/password`, { password })} />}
    </>
  );
}
