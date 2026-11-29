"use client";
import Link from "next/link";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Check, Search } from "lucide-react";
import { clientFull, clientLimit, firmsUsed, useClient, useClientOptions, type ClientRow } from "@/features/admin/clients-hooks";
import { useOrgMutation, type OwnerInvite } from "@/features/admin/orgs-hooks";
import { usePlans } from "@/features/admin/hooks";
import { MODULES } from "@/features/admin/types";
import { api, ApiError } from "@/shared/api-client";
import { checkGstin } from "@/shared/gst";
import { Button } from "@/ui/primitives/button";
import { DField, DInput, DSelect, DTextarea, Toggle } from "@/ui/desktop/controls";
import { InviteLink } from "@/ui/admin/invite-link";
import { PageHeader, Panel } from "@/ui/desktop/page";
import { toast } from "@/ui/mobile/toast";
import { cn } from "@/ui/cn";
import { PrimaryBadge, firmsText } from "@/ui/admin/firm-badge";

const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);
const ALL = MODULES.map(([k]) => k as string);

/** Create an organization: profile, plan and modules, and its first Owner (who gets a one-time invite link). */
export default function NewOrgPage() {
  return <Suspense><NewOrgForm /></Suspense>;
}

function NewOrgForm() {
  const presetClient = useSearchParams().get("clientId") ?? "";
  const { data: plans } = usePlans();
  const [mode, setMode] = useState<"new" | "existing">(presetClient ? "existing" : "new");
  const [clientId, setClientId] = useState(presetClient);
  const [clientQ, setClientQ] = useState("");
  const clients = useClientOptions(clientQ);
  const presetInfo = useClient(clientId);
  const selected: ClientRow | undefined = clients.data?.find((c) => c.id === clientId) ?? (presetInfo.data?.id === clientId ? presetInfo.data : undefined);
  const adding = mode === "existing";
  const [f, setF] = useState({ name: "", slug: "", planId: "", legalName: "", gstin: "", address: "", phone: "", ownerName: "", ownerContact: "", ownerPassword: "" });
  const [ownerMode, setOwnerMode] = useState<"link" | "login">("link");
  const [slugEdited, setSlugEdited] = useState(false);
  const [modules, setModules] = useState<string[]>(ALL);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [created, setCreated] = useState<{ id: string; name: string; invite: OwnerInvite | null; login?: { existing: boolean }; addedTo?: string } | null>(null);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF((v) => ({ ...v, [k]: e.target.value }));
  const g = f.gstin.trim() ? checkGstin(f.gstin.trim().toUpperCase()) : null;
  const isEmail = f.ownerContact.includes("@");
  const slug = slugEdited ? f.slug : slugify(f.name);

  const m = useOrgMutation(() => {
    const clean = (v: string) => (v.trim() ? v.trim() : undefined);
    const profile = Object.fromEntries(Object.entries({ legalName: clean(f.legalName), gstin: clean(f.gstin)?.toUpperCase(), address: clean(f.address), phone: clean(f.phone) }).filter(([, v]) => v !== undefined));
    return api.post<{ id: string; name: string; ownerInvite: OwnerInvite | null; ownerLogin: { existing: boolean } | null }>("/api/admin/orgs", {
      name: f.name.trim(), slug: slug || undefined,
      // When adding a firm to a client, the plan and modules start from its primary firm (the server fills them in).
      ...(adding ? { clientId } : { planId: f.planId || undefined, modules }),
      ...(Object.keys(profile).length ? { profile } : {}),
      owner: { name: f.ownerName.trim(), ...(isEmail ? { email: f.ownerContact.trim() } : { phone: f.ownerContact.trim() }), ...(ownerMode === "login" ? { password: f.ownerPassword } : {}) },
    });
  });

  const pickPlan = (id: string) => { setF((v) => ({ ...v, planId: id })); const p = plans?.find((x) => x.id === id); if (p?.modules.length) setModules(p.modules); };
  const clientOk = !adding || (!!clientId && !!selected && !clientFull(selected));
  const valid = clientOk && f.name.trim().length >= 2 && f.ownerName.trim() && f.ownerContact.trim().length >= 5 && (ownerMode === "link" || f.ownerPassword.length >= 8) && !(g && !g.valid) && (adding || modules.length > 0);

  if (created) return (
    <>
      <PageHeader title={created.addedTo ? "Firm added" : "Organization created"} />
      <Panel className="max-w-2xl">
        <div className="space-y-5 p-6">
          <div className="flex items-center gap-3"><span className="grid size-10 place-items-center rounded-full bg-brand-soft text-brand"><Check size={20} strokeWidth={3} /></span><div><p className="font-semibold">{created.name} is ready</p><p className="text-sm text-muted">{created.addedTo ? `Added as another firm of ${created.addedTo}. ` : ""}Roles, categories, a cash account and bill numbering were set up for it.</p></div></div>
          {created.invite
            ? <InviteLink url={created.invite.url} expiresInDays={created.invite.expiresInDays} who={f.ownerName} existing={created.invite.existing} />
            : <div className="rounded-lg border border-border bg-surface/60 p-4 text-sm"><p className="font-semibold">{f.ownerName}&apos;s login is ready</p><p className="mt-1 text-muted">{created.login?.existing ? `${f.ownerContact} already had a login, so they were added to this business with their existing password.` : `They can sign in at the normal sign-in page with ${f.ownerContact} and the password you set. Tell them the password yourself; it is not shown again.`}</p></div>}
          <div className="flex gap-3">
            <Link href={`/admin/orgs/${created.id}`}><Button size="sm">Open organization</Button></Link>
            <Button variant="outline" size="sm" onClick={() => { setCreated(null); setF({ name: "", slug: "", planId: "", legalName: "", gstin: "", address: "", phone: "", ownerName: "", ownerContact: "", ownerPassword: "" }); setOwnerMode("link"); setSlugEdited(false); setModules(ALL); }}>Create another</Button>
          </div>
        </div>
      </Panel>
    </>
  );

  return (
    <>
      <PageHeader title={adding ? "Add a firm" : "New organization"} description={adding ? "Another firm for an existing client. Its books are completely separate." : "Set up a client business and give its owner access."} />
      <form onSubmit={(e) => {
        e.preventDefault();
        setErrors({});
        m.mutate(undefined as never, {
          onSuccess: (r) => { const o = r as { id: string; name: string; ownerInvite: OwnerInvite | null; ownerLogin: { existing: boolean } | null }; setCreated({ id: o.id, name: o.name, invite: o.ownerInvite, login: o.ownerLogin ?? undefined, addedTo: adding ? selected?.name : undefined }); },
          onError: (err) => { if (err instanceof ApiError) { setErrors(err.fields ?? {}); toast(err.message, { tone: "error" }); } else toast("Could not create", { tone: "error" }); },
        });
      }} className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-6">
          <Panel title="Client"><div className="space-y-4 p-5">
            <div role="radiogroup" aria-label="Client" className="grid gap-2 sm:grid-cols-2">
              {([["new", "New client", "A new business. This is its primary firm."], ["existing", "Another firm of an existing client", "Up to 3 firms per client, each completely separate."]] as const).map(([v, title, hint]) => (
                <button key={v} type="button" role="radio" aria-checked={mode === v} onClick={() => setMode(v)}
                  className={cn("rounded-lg border p-3 text-left transition", mode === v ? "border-brand bg-brand-soft/50" : "border-border hover:bg-surface")}>
                  <p className="text-sm font-semibold">{title}</p><p className="text-xs text-muted">{hint}</p>
                </button>
              ))}
            </div>
            {adding && (
              <div className="space-y-2">
                <div className="relative"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" /><DInput value={clientQ} onChange={(e) => setClientQ(e.target.value)} placeholder="Search clients" className="pl-9" aria-label="Search clients" /></div>
                <div className="max-h-56 divide-y divide-border overflow-y-auto rounded-lg border border-border">
                  {clients.isLoading && <p className="px-3 py-4 text-sm text-muted">Loading…</p>}
                  {clients.data?.map((c) => {
                    const full = clientFull(c);
                    return (
                      <button key={c.id} type="button" disabled={full} aria-pressed={clientId === c.id} onClick={() => setClientId(c.id)}
                        className={cn("flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left text-sm", clientId === c.id && "bg-brand-soft/60", full ? "cursor-not-allowed opacity-50" : "hover:bg-surface")}>
                        <span className="min-w-0"><span className="block truncate font-medium">{c.name}</span><span className="block truncate text-xs text-muted">{c.firms.map((x) => x.name).join(" · ")}</span></span>
                        <span className="shrink-0 text-xs text-muted">{full ? "Full · " : ""}{firmsText(firmsUsed(c), clientLimit(c))}</span>
                      </button>
                    );
                  })}
                  {clients.data?.length === 0 && <p className="px-3 py-4 text-sm text-muted">No clients match.</p>}
                </div>
                {selected && clientFull(selected) && <p className="text-xs text-danger">{selected.name} already has all {clientLimit(selected)} firms. Raise its limit on the client page, or archive a firm.</p>}
                {selected && !clientFull(selected) && <p className="flex items-center gap-2 text-xs text-muted">Adding to <b className="text-ink">{selected.name}</b><PrimaryBadge />{selected.firms.find((x) => x.isPrimary)?.name}. The plan and modules start the same as the primary firm&apos;s; change them on the firm afterwards.</p>}
              </div>
            )}
          </div></Panel>
          <Panel title="Firm"><div className="space-y-4 p-5">
            <DField label="Business name" error={errors.name}><DInput value={f.name} onChange={set("name")} autoFocus required /></DField>
            <DField label="Slug" hint="Used in internal links. Lowercase letters, numbers and dashes." error={errors.slug}><DInput value={slug} onChange={(e) => { setSlugEdited(true); setF((v) => ({ ...v, slug: e.target.value.toLowerCase() })); }} /></DField>
            {!adding && <DField label="Plan"><DSelect value={f.planId} onChange={(e) => pickPlan(e.target.value)}><option value="">No plan</option>{plans?.filter((p) => p.active).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</DSelect></DField>}
          </div></Panel>
          {!adding && <Panel title="Modules"><div className="divide-y divide-border">
            {MODULES.map(([k, label]) => (
              <div key={k} className="flex items-center justify-between px-5 py-3.5"><span className="text-sm font-medium">{label}</span><Toggle label={label} checked={modules.includes(k)} onChange={(on) => setModules((ms) => (on ? [...ms, k] : ms.filter((x) => x !== k)))} /></div>
            ))}
          </div></Panel>}
        </div>
        <div className="space-y-6">
          <Panel title="Business profile (optional)"><div className="space-y-4 p-5">
            <DField label="Legal name"><DInput value={f.legalName} onChange={set("legalName")} /></DField>
            <DField label="GSTIN" error={errors.gstin ?? (g && !g.valid ? g.reason : undefined)} hint={g?.valid ? `Valid · ${g.stateName} · PAN ${g.pan}. State and PAN fill in automatically.` : "Leave empty if not registered."}><DInput value={f.gstin} onChange={(e) => setF((v) => ({ ...v, gstin: e.target.value.toUpperCase() }))} maxLength={15} /></DField>
            <DField label="Address"><DTextarea rows={2} value={f.address} onChange={set("address")} /></DField>
            <DField label="Phone"><DInput value={f.phone} onChange={set("phone")} inputMode="tel" /></DField>
          </div></Panel>
          <Panel title="First Owner"><div className="space-y-4 p-5">
            <DField label="Owner name" error={errors["owner.name"]}><DInput value={f.ownerName} onChange={set("ownerName")} required /></DField>
            <div role="radiogroup" aria-label="How the owner gets in" className="grid gap-2 sm:grid-cols-2">
              {([["link", "Send an invite link", "You copy a one-time link. They choose their own password."], ["login", "Create the login here", "You set the password now and tell them. If the owner already has an Easerp login, you get an invite link instead and no password is set."]] as const).map(([v, t, h]) => (
                <button key={v} type="button" role="radio" aria-checked={ownerMode === v} onClick={() => setOwnerMode(v)} className={cn("rounded-lg border p-3 text-left transition", ownerMode === v ? "border-brand bg-brand-soft/50" : "border-border hover:bg-surface")}>
                  <span className="block text-sm font-semibold">{t}</span><span className="block text-xs text-muted">{h}</span>
                </button>
              ))}
            </div>
            <DField label="Email or phone" error={errors.owner}><DInput value={f.ownerContact} onChange={set("ownerContact")} required /></DField>
            {ownerMode === "login" && <DField label="Password" hint="At least 8 characters. The owner can change it later in Settings." error={errors["owner.password"]}><DInput type="password" value={f.ownerPassword} onChange={set("ownerPassword")} autoComplete="new-password" required /></DField>}
          </div></Panel>
          <div className="flex justify-end gap-3"><Link href="/admin/orgs"><Button type="button" variant="outline" size="sm">Cancel</Button></Link><Button size="sm" disabled={!valid || m.isPending}>{m.isPending ? "Creating…" : "Create organization"}</Button></div>
        </div>
      </form>
    </>
  );
}
