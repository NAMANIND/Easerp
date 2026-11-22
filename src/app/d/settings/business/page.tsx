"use client";
import { useState } from "react";
import { FormFooter, OwnerNotice, SettingsLoader } from "@/features/settings/desktop/kit";
import type { Settings } from "@/features/settings/hooks";
import { PhotoField } from "@/features/uploads/photo-field";
import { checkGstin } from "@/shared/gst";
import { DField, DInput, DTextarea } from "@/ui/desktop/controls";
import { PageHeader, Panel } from "@/ui/desktop/page";
import { Button } from "@/ui/primitives/button";

function Form({ s, save, disabled, busy }: { s: Settings; save: (p: Record<string, unknown>) => Promise<boolean>; disabled: boolean; busy: boolean }) {
  const [f, setF] = useState({ legalName: s.legalName ?? "", gstin: s.gstin ?? "", address: s.address ?? "", phone: s.phone ?? "", email: s.email ?? "", bankDetails: s.bankDetails ?? "", upiId: s.upiId ?? "" });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF((v) => ({ ...v, [k]: e.target.value }));
  const [logoId, setLogoId] = useState<string | null>(s.logoId);
  const [signatureId, setSignatureId] = useState<string | null>(s.signatureId);
  const g = f.gstin.trim() ? checkGstin(f.gstin.trim().toUpperCase()) : null;
  const clean = (v: string) => (v.trim() ? v.trim() : null);
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Panel title="Business">
        <div className="space-y-4 p-5">
          <DField label="Business name"><DInput value={f.legalName} onChange={set("legalName")} disabled={disabled} /></DField>
          <DField label="Your GSTIN" hint="Leave empty if you are not GST-registered." error={g && !g.valid ? g.reason : undefined}>
            <DInput value={f.gstin} onChange={(e) => setF((v) => ({ ...v, gstin: e.target.value.toUpperCase() }))} maxLength={15} disabled={disabled} className="font-mono tracking-wide" />
          </DField>
          {g?.valid && <p className="rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand">Valid · {g.stateName} (state {g.stateCode}) · PAN {g.pan}. State and PAN fill in automatically.</p>}
          <DField label="Address"><DTextarea rows={3} value={f.address} onChange={set("address")} disabled={disabled} /></DField>
        </div>
      </Panel>
      <div className="space-y-6">
        <Panel title="Contact">
          <div className="grid gap-4 p-5 sm:grid-cols-2">
            <DField label="Phone"><DInput value={f.phone} onChange={set("phone")} inputMode="tel" disabled={disabled} /></DField>
            <DField label="Email"><DInput value={f.email} onChange={set("email")} inputMode="email" disabled={disabled} /></DField>
          </div>
        </Panel>
        <Panel title="Logo and signature">
          <div className="space-y-5 p-5">
            <PhotoField variant="desktop" purpose="logo" label="Company logo" hint="JPG or PNG. Shown at the top of every bill you make from now on." value={logoId} onChange={setLogoId} disabled={disabled} />
            <PhotoField variant="desktop" purpose="signature" label="Signature" hint="A photo of your signature on white paper. Printed above 'Authorised signatory'." value={signatureId} onChange={setSignatureId} disabled={disabled} />
          </div>
        </Panel>
        <Panel title="Payment details printed on bills">
          <div className="space-y-4 p-5">
            <DField label="Bank details"><DTextarea rows={3} value={f.bankDetails} onChange={set("bankDetails")} placeholder="Bank, account number, IFSC" disabled={disabled} /></DField>
            <DField label="UPI ID"><DInput value={f.upiId} onChange={set("upiId")} disabled={disabled} /></DField>
          </div>
        </Panel>
      </div>
      <div className="lg:col-span-2">
        <FormFooter>
          <p className="mr-auto text-sm text-muted">Set once. Printed on every bill, so you never type it while billing.</p>
          <Button size="sm" disabled={disabled || busy || (!!g && !g.valid)}
            onClick={() => save({ legalName: clean(f.legalName), gstin: clean(f.gstin)?.toUpperCase() ?? null, address: clean(f.address), phone: clean(f.phone), email: clean(f.email), bankDetails: clean(f.bankDetails), upiId: clean(f.upiId), logoId, signatureId })}>{busy ? "Saving…" : "Save changes"}</Button>
        </FormFooter>
      </div>
    </div>
  );
}

export default function BusinessSettings() {
  return (
    <>
      <PageHeader title="Business details" description="Your company's details, printed on every bill." />
      <SettingsLoader>{(s, save, disabled, busy) => (<>{disabled && <OwnerNotice what="business details" />}<Form key={s.gstin ?? "none"} s={s} save={save} disabled={disabled} busy={busy} /></>)}</SettingsLoader>
    </>
  );
}
