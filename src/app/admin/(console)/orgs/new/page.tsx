"use client";
import Link from "next/link";
import { useState } from "react";
import { Check } from "lucide-react";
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

const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);
const ALL = MODULES.map(([k]) => k as string);

/** Create an organization: profile, plan and modules, and its first Owner (who gets a one-time invite link). */
export default function NewOrgPage() {
  const { data: plans } = usePlans();
  const [f, setF] = useState({ name: "", slug: "", planId: "", legalName: "", gstin: "", address: "", phone: "", ownerName: "", ownerContact: "" });
  const [slugEdited, setSlugEdited] = useState(false);
  const [modules, setModules] = useState<string[]>(ALL);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [created, setCreated] = useState<{ id: string; name: string; invite: OwnerInvite } | null>(null);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF((v) => ({ ...v, [k]: e.target.value }));
  const g = f.gstin.trim() ? checkGstin(f.gstin.trim().toUpperCase()) : null;
  const isEmail = f.ownerContact.includes("@");
  const slug = slugEdited ? f.slug : slugify(f.name);

  const m = useOrgMutation(() => {
    const clean = (v: string) => (v.trim() ? v.trim() : undefined);
    const profile = Object.fromEntries(Object.entries({ legalName: clean(f.legalName), gstin: clean(f.gstin)?.toUpperCase(), address: clean(f.address), phone: clean(f.phone) }).filter(([, v]) => v !== undefined));
    return api.post<{ id: string; name: string; ownerInvite: OwnerInvite }>("/api/admin/orgs", {
      name: f.name.trim(), slug: slug || undefined, planId: f.planId || undefined, modules,
      ...(Object.keys(profile).length ? { profile } : {}),
      owner: { name: f.ownerName.trim(), ...(isEmail ? { email: f.ownerContact.trim() } : { phone: f.ownerContact.trim() }) },
    });
  });

  const pickPlan = (id: string) => { setF((v) => ({ ...v, planId: id })); const p = plans?.find((x) => x.id === id); if (p?.modules.length) setModules(p.modules); };
  const valid = f.name.trim().length >= 2 && f.ownerName.trim() && f.ownerContact.trim().length >= 5 && !(g && !g.valid) && modules.length > 0;

  if (created) return (
    <>
      <PageHeader title="Organization created" />
      <Panel className="max-w-2xl">
        <div className="space-y-5 p-6">
          <div className="flex items-center gap-3"><span className="grid size-10 place-items-center rounded-full bg-brand-soft text-brand"><Check size={20} strokeWidth={3} /></span><div><p className="font-semibold">{created.name} is ready</p><p className="text-sm text-muted">Roles, categories, a cash account and bill numbering were set up for it.</p></div></div>
          <InviteLink url={created.invite.url} expiresInDays={created.invite.expiresInDays} who={f.ownerName} />
          <div className="flex gap-3">
            <Link href={`/admin/orgs/${created.id}`}><Button size="sm">Open organization</Button></Link>
            <Button variant="outline" size="sm" onClick={() => { setCreated(null); setF({ name: "", slug: "", planId: "", legalName: "", gstin: "", address: "", phone: "", ownerName: "", ownerContact: "" }); setSlugEdited(false); setModules(ALL); }}>Create another</Button>
          </div>
        </div>
      </Panel>
    </>
  );

  return (
    <>
      <PageHeader title="New organization" description="Set up a client business and invite its owner." />
      <form onSubmit={(e) => {
        e.preventDefault();
        setErrors({});
        m.mutate(undefined as never, {
          onSuccess: (r) => { const o = r as { id: string; name: string; ownerInvite: OwnerInvite }; setCreated({ id: o.id, name: o.name, invite: o.ownerInvite }); },
          onError: (err) => { if (err instanceof ApiError) { setErrors(err.fields ?? {}); toast(err.message, { tone: "error" }); } else toast("Could not create", { tone: "error" }); },
        });
      }} className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-6">
          <Panel title="Organization"><div className="space-y-4 p-5">
            <DField label="Business name" error={errors.name}><DInput value={f.name} onChange={set("name")} autoFocus required /></DField>
            <DField label="Slug" hint="Used in internal links. Lowercase letters, numbers and dashes." error={errors.slug}><DInput value={slug} onChange={(e) => { setSlugEdited(true); setF((v) => ({ ...v, slug: e.target.value.toLowerCase() })); }} /></DField>
            <DField label="Plan"><DSelect value={f.planId} onChange={(e) => pickPlan(e.target.value)}><option value="">No plan</option>{plans?.filter((p) => p.active).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</DSelect></DField>
          </div></Panel>
          <Panel title="Modules" ><div className="divide-y divide-border">
            {MODULES.map(([k, label]) => (
              <div key={k} className="flex items-center justify-between px-5 py-3.5"><span className="text-sm font-medium">{label}</span><Toggle label={label} checked={modules.includes(k)} onChange={(on) => setModules((ms) => (on ? [...ms, k] : ms.filter((x) => x !== k)))} /></div>
            ))}
          </div></Panel>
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
            <DField label="Email or phone" error={errors.owner} hint="They get a one-time invite link to set their password."><DInput value={f.ownerContact} onChange={set("ownerContact")} required /></DField>
          </div></Panel>
          <div className="flex justify-end gap-3"><Link href="/admin/orgs"><Button type="button" variant="outline" size="sm">Cancel</Button></Link><Button size="sm" disabled={!valid || m.isPending}>{m.isPending ? "Creating…" : "Create organization"}</Button></div>
        </div>
      </form>
    </>
  );
}
