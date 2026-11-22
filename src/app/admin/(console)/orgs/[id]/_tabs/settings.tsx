"use client";
import { useState } from "react";
import { useOrgMutation, type OrgDetail, type OrgSettingsFull } from "@/features/admin/orgs-hooks";
import { api, ApiError } from "@/shared/api-client";
import { checkGstin } from "@/shared/gst";
import { Button } from "@/ui/primitives/button";
import { DField, DInput, DSelect, DTextarea } from "@/ui/desktop/controls";
import { Panel } from "@/ui/desktop/page";
import { toast } from "@/ui/mobile/toast";

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** A client's business settings, editable here for support. Every change is audited. */
export function SettingsTab({ org }: { org: OrgDetail }) {
  if (!org.settings) return <p className="text-sm text-muted">This organization has no settings row.</p>;
  return <Form key={JSON.stringify(org.settings)} orgId={org.id} s={org.settings} />;
}

function Form({ orgId, s }: { orgId: string; s: OrgSettingsFull }) {
  const [f, setF] = useState({
    legalName: s.legalName ?? "", gstin: s.gstin ?? "", address: s.address ?? "", phone: s.phone ?? "", email: s.email ?? "", bankDetails: s.bankDetails ?? "", upiId: s.upiId ?? "",
    defaultTemplate: s.defaultTemplate, accentColor: s.accentColor, defaultCreditDays: String(s.defaultCreditDays), defaultTaxRate: s.defaultTaxRate ? String(Number(s.defaultTaxRate)) : "",
    billTerms: s.billTerms ?? "", billFooter: s.billFooter ?? "", billDeclaration: s.billDeclaration ?? "",
    weekEndDay: String(s.weekEndDay), hoursPerDay: String(s.hoursPerDay), overtimeMultiplier: String(Number(s.overtimeMultiplier)), defaultPayMode: s.defaultPayMode,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF((v) => ({ ...v, [k]: e.target.value }));
  const g = f.gstin.trim() ? checkGstin(f.gstin.trim().toUpperCase()) : null;
  const n = (v: string) => (v.trim() ? v.trim() : null);
  const m = useOrgMutation(() => api.patch(`/api/admin/orgs/${orgId}/settings`, {
    legalName: n(f.legalName), gstin: n(f.gstin)?.toUpperCase() ?? null, address: n(f.address), phone: n(f.phone), email: n(f.email), bankDetails: n(f.bankDetails), upiId: n(f.upiId),
    defaultTemplate: f.defaultTemplate, accentColor: f.accentColor, defaultCreditDays: Number(f.defaultCreditDays) || 0, defaultTaxRate: f.defaultTaxRate === "" ? null : Number(f.defaultTaxRate),
    billTerms: n(f.billTerms), billFooter: n(f.billFooter), billDeclaration: n(f.billDeclaration),
    weekEndDay: Number(f.weekEndDay), hoursPerDay: Number(f.hoursPerDay) || 8, overtimeMultiplier: Number(f.overtimeMultiplier) || 1, defaultPayMode: f.defaultPayMode,
  }));

  return (
    <form className="grid gap-6 lg:grid-cols-2" onSubmit={(e) => {
      e.preventDefault(); setErrors({});
      m.mutate(undefined as never, { onSuccess: () => toast("Settings saved"), onError: (err) => { if (err instanceof ApiError) { setErrors(err.fields ?? {}); toast(err.message, { tone: "error" }); } else toast("Failed", { tone: "error" }); } });
    }}>
      <div className="space-y-6">
        <Panel title="Business details"><div className="space-y-4 p-5">
          <DField label="Legal name" error={errors.legalName}><DInput value={f.legalName} onChange={set("legalName")} /></DField>
          <DField label="GSTIN" error={errors.gstin ?? (g && !g.valid ? g.reason : undefined)} hint={g?.valid ? `Valid · ${g.stateName} · PAN ${g.pan}. State and PAN fill in on save.` : "Checked on save. State and PAN fill in automatically."}><DInput value={f.gstin} maxLength={15} onChange={(e) => setF((v) => ({ ...v, gstin: e.target.value.toUpperCase() }))} /></DField>
          <DField label="Address"><DTextarea rows={2} value={f.address} onChange={set("address")} /></DField>
          <div className="grid grid-cols-2 gap-4"><DField label="Phone"><DInput value={f.phone} onChange={set("phone")} /></DField><DField label="Email" error={errors.email}><DInput value={f.email} onChange={set("email")} /></DField></div>
          <DField label="Bank details"><DTextarea rows={2} value={f.bankDetails} onChange={set("bankDetails")} /></DField>
          <DField label="UPI ID"><DInput value={f.upiId} onChange={set("upiId")} /></DField>
        </div></Panel>
      </div>
      <div className="space-y-6">
        <Panel title="Bill defaults"><div className="space-y-4 p-5">
          <div className="grid grid-cols-2 gap-4">
            <DField label="Template"><DSelect value={f.defaultTemplate} onChange={set("defaultTemplate")}><option value="classic">Classic</option><option value="modern">Modern</option><option value="compact">Compact</option></DSelect></DField>
            <DField label="Accent colour" error={errors.accentColor}><DInput value={f.accentColor} onChange={set("accentColor")} /></DField>
            <DField label="Credit days"><DInput value={f.defaultCreditDays} onChange={set("defaultCreditDays")} inputMode="numeric" /></DField>
            <DField label="Default GST %"><DInput value={f.defaultTaxRate} onChange={set("defaultTaxRate")} inputMode="decimal" placeholder="None" /></DField>
          </div>
          <DField label="Terms"><DTextarea rows={2} value={f.billTerms} onChange={set("billTerms")} /></DField>
          <DField label="Declaration"><DTextarea rows={2} value={f.billDeclaration} onChange={set("billDeclaration")} /></DField>
          <DField label="Footer"><DInput value={f.billFooter} onChange={set("billFooter")} /></DField>
        </div></Panel>
        <Panel title="Payroll rules"><div className="grid grid-cols-2 gap-4 p-5">
          <DField label="Pay week ends on"><DSelect value={f.weekEndDay} onChange={set("weekEndDay")}>{DAYS.map((d, i) => <option key={d} value={i}>{d}</option>)}</DSelect></DField>
          <DField label="Hours in a day"><DInput value={f.hoursPerDay} onChange={set("hoursPerDay")} inputMode="numeric" /></DField>
          <DField label="Overtime multiplier"><DInput value={f.overtimeMultiplier} onChange={set("overtimeMultiplier")} inputMode="decimal" /></DField>
          <DField label="Usual pay mode"><DSelect value={f.defaultPayMode} onChange={set("defaultPayMode")}><option value="CASH">Cash</option><option value="UPI">UPI</option><option value="BANK">Bank</option><option value="CHEQUE">Cheque</option></DSelect></DField>
        </div></Panel>
        <div className="flex justify-end"><Button size="sm" disabled={m.isPending || (!!g && !g.valid)}>{m.isPending ? "Saving…" : "Save settings"}</Button></div>
      </div>
    </form>
  );
}
