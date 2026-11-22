"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { SaveBar, SettingsScreen } from "@/features/settings/mobile/settings-form";
import type { Settings } from "@/features/settings/hooks";
import { checkGstin } from "@/shared/gst";
import { AppBar } from "@/ui/mobile/app-bar";
import { PhotoField } from "@/features/uploads/photo-field";
import { Field, Input } from "@/ui/primitives/input";

function Form({ s, save, disabled, busy }: { s: Settings; save: (p: Record<string, unknown>) => Promise<boolean>; disabled: boolean; busy: boolean }) {
  const router = useRouter();
  const [f, setF] = useState({ legalName: s.legalName ?? "", gstin: s.gstin ?? "", address: s.address ?? "", phone: s.phone ?? "", email: s.email ?? "", bankDetails: s.bankDetails ?? "", upiId: s.upiId ?? "" });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF((v) => ({ ...v, [k]: e.target.value }));
  const [logoId, setLogoId] = useState<string | null>(s.logoId);
  const [signatureId, setSignatureId] = useState<string | null>(s.signatureId);
  const g = f.gstin.trim() ? checkGstin(f.gstin.trim().toUpperCase()) : null;
  const clean = (v: string) => (v.trim() ? v.trim() : null);
  return (
    <>
      <main className="space-y-5 px-4 pb-32">
        <p className="text-sm text-muted">Set this once. It is printed on every bill, so you never type it while billing.</p>
        <Field label="Business name"><Input value={f.legalName} onChange={set("legalName")} disabled={disabled} /></Field>
        <Field label="Your GSTIN (leave empty if not registered)" error={g && !g.valid ? g.reason : undefined}>
          <Input value={f.gstin} onChange={(e) => setF((v) => ({ ...v, gstin: e.target.value.toUpperCase() }))} maxLength={15} autoCapitalize="characters" disabled={disabled} />
        </Field>
        {g?.valid && <p className="-mt-3 rounded-xl bg-brand-soft px-4 py-2.5 text-sm text-brand">Valid · {g.stateName} (state {g.stateCode}) · PAN {g.pan}. Filled in automatically.</p>}
        <Field label="Address"><textarea value={f.address} onChange={set("address")} disabled={disabled} rows={3} className="w-full rounded-xl border border-border bg-bg px-4 py-3 text-base outline-none focus:border-brand focus:ring-2 focus:ring-brand/20" /></Field>
        <Field label="Phone"><Input value={f.phone} onChange={set("phone")} inputMode="tel" disabled={disabled} /></Field>
        <Field label="Email"><Input value={f.email} onChange={set("email")} inputMode="email" disabled={disabled} /></Field>
        <Field label="Bank details (printed on bills)"><textarea value={f.bankDetails} onChange={set("bankDetails")} disabled={disabled} rows={3} placeholder="Bank, account number, IFSC" className="w-full rounded-xl border border-border bg-bg px-4 py-3 text-base outline-none placeholder:text-muted/60 focus:border-brand focus:ring-2 focus:ring-brand/20" /></Field>
        <Field label="UPI ID"><Input value={f.upiId} onChange={set("upiId")} disabled={disabled} /></Field>
        <PhotoField purpose="logo" label="Company logo" hint="JPG or PNG. Shown at the top of every bill you make from now on." value={logoId} onChange={setLogoId} disabled={disabled} />
        <PhotoField purpose="signature" label="Signature" hint="A photo of your signature on white paper. Printed above 'Authorised signatory'." value={signatureId} onChange={setSignatureId} disabled={disabled} />
      </main>
      <SaveBar disabled={disabled || (!!g && !g.valid)} busy={busy}
        onClick={async () => { if (await save({ legalName: clean(f.legalName), gstin: clean(f.gstin)?.toUpperCase() ?? null, address: clean(f.address), phone: clean(f.phone), email: clean(f.email), bankDetails: clean(f.bankDetails), upiId: clean(f.upiId), logoId, signatureId })) router.back(); }} />
    </>
  );
}

export default function BusinessSettings() {
  return (
    <>
      <AppBar back title="Business details" />
      <SettingsScreen>{(s, save, disabled, busy) => <Form key={s.gstin ?? "none"} s={s} save={save} disabled={disabled} busy={busy} />}</SettingsScreen>
    </>
  );
}
