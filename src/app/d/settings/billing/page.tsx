"use client";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { FormFooter, OwnerNotice, SettingsLoader, api, textarea } from "@/features/settings/desktop/kit";
import { useNumbering, type Settings } from "@/features/settings/hooks";
import { cn } from "@/ui/cn";
import { DField, DInput } from "@/ui/desktop/controls";
import { PdfPreview } from "@/features/billing/pdf-preview";
import { PhotoField } from "@/features/uploads/photo-field";
import { PageHeader, Panel } from "@/ui/desktop/page";
import { Button } from "@/ui/primitives/button";
import { Chip } from "@/ui/primitives/chip";

const TEMPLATES = [["classic", "Classic"], ["modern", "Modern"], ["compact", "Compact"]] as const;
const ACCENTS = ["#0f766e", "#1d4ed8", "#7c3aed", "#be123c", "#b45309", "#0f172a"];
const GST = ["0", "5", "12", "18", "28"];

function Form({ s, save, disabled, busy }: { s: Settings; save: (p: Record<string, unknown>) => Promise<boolean>; disabled: boolean; busy: boolean }) {
  const qc = useQueryClient();
  const { data: series } = useNumbering();
  const bill = series?.find((x) => x.key === "BILL");
  const [f, setF] = useState({ template: s.defaultTemplate, accent: s.accentColor, credit: String(s.defaultCreditDays), tax: s.defaultTaxRate ? String(Number(s.defaultTaxRate)) : "", terms: s.billTerms ?? "", footer: s.billFooter ?? "", declaration: s.billDeclaration ?? "", upi: s.upiId ?? "", qr: s.showUpiQr !== false, logo: s.logoId, sig: s.signatureId });
  const [prefix, setPrefix] = useState<string | null>(null);
  const [next, setNext] = useState<string | null>(null);
  const nPrefix = prefix ?? bill?.prefix ?? "";
  const nNext = next ?? String(bill?.next ?? "");
  const example = `${nPrefix}${nNext.padStart(bill?.padding ?? 4, "0")}`;
  const clean = (v: string) => (v.trim() ? v.trim() : null);

  async function onSave() {
    const ok = await save({ defaultTemplate: f.template, accentColor: f.accent, defaultCreditDays: Number(f.credit) || 0, defaultTaxRate: f.tax === "" ? null : Number(f.tax), billTerms: clean(f.terms), billFooter: clean(f.footer), billDeclaration: clean(f.declaration), upiId: clean(f.upi), showUpiQr: f.qr, logoId: f.logo, signatureId: f.sig });
    if (ok && bill && (prefix !== null || next !== null)) {
      await api.patch("/api/v1/settings/numbering", { key: "BILL", prefix: nPrefix, next: Number(nNext) || bill.next });
      qc.invalidateQueries({ queryKey: ["numbering"] });
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-5">
      <div className="space-y-6 lg:col-span-3">
        <Panel title="Look">
          <div className="space-y-5 p-5">
            <div><p className="mb-2 text-sm font-medium">Default template</p><div className="flex gap-2">{TEMPLATES.map(([v, l]) => <Chip key={v} active={f.template === v} disabled={disabled} onClick={() => setF({ ...f, template: v })}>{l}</Chip>)}</div></div>
            <div><p className="mb-2 text-sm font-medium">Accent colour</p><div className="flex items-center gap-3">{ACCENTS.map((c) => <button key={c} aria-label={c} disabled={disabled} onClick={() => setF({ ...f, accent: c })} className={cn("size-8 rounded-full ring-offset-2", f.accent === c && "ring-2 ring-ink")} style={{ background: c }} />)}</div></div>
            <p className="text-xs text-muted">New bills start with this look. You can still change one bill&apos;s look on the bill itself.</p>
          </div>
        </Panel>
        <Panel title="Logo and signature">
          <div className="space-y-5 p-5">
            <PhotoField variant="desktop" purpose="logo" label="Company logo" hint="JPG or PNG. Printed at the top of the bill." value={f.logo} onChange={(id) => setF({ ...f, logo: id })} disabled={disabled} />
            <PhotoField variant="desktop" purpose="signature" label="Signature" hint="A photo of your signature on white paper. Printed above 'Authorised signatory' at the bottom right. Old bills keep what they had when they were made." value={f.sig} onChange={(id) => setF({ ...f, sig: id })} disabled={disabled} />
          </div>
        </Panel>
        <Panel title="Numbering and terms">
          <div className="grid gap-4 p-5 sm:grid-cols-2">
            <DField label="Bill number prefix"><DInput value={nPrefix} onChange={(e) => setPrefix(e.target.value)} disabled={disabled} /></DField>
            <DField label="Next number" hint={`The next bill will be ${example || "—"}. Change only to continue an existing series.`}><DInput value={nNext} onChange={(e) => /^\d*$/.test(e.target.value) && setNext(e.target.value)} inputMode="numeric" disabled={disabled} /></DField>
            <DField label="Credit days" hint="Due date = bill date + this."><DInput value={f.credit} onChange={(e) => /^\d*$/.test(e.target.value) && setF({ ...f, credit: e.target.value })} inputMode="numeric" disabled={disabled} /></DField>
            <div><p className="mb-2 text-sm font-medium">Default GST % for items without one</p><div className="flex flex-wrap gap-2"><Chip active={f.tax === ""} disabled={disabled} onClick={() => setF({ ...f, tax: "" })}>None</Chip>{GST.map((r) => <Chip key={r} active={f.tax === r} disabled={disabled} onClick={() => setF({ ...f, tax: r })}>{r}%</Chip>)}</div></div>
            <DField label="Terms (printed on bills)" className="sm:col-span-2"><textarea rows={3} value={f.terms} onChange={(e) => setF({ ...f, terms: e.target.value })} disabled={disabled} className={textarea} /></DField>
            <DField label="Declaration"><textarea rows={2} value={f.declaration} onChange={(e) => setF({ ...f, declaration: e.target.value })} disabled={disabled} className={textarea} /></DField>
            <DField label="Footer line"><DInput value={f.footer} onChange={(e) => setF({ ...f, footer: e.target.value })} disabled={disabled} /></DField>
          </div>
        </Panel>
        <Panel title="Pay by UPI">
          <div className="grid gap-4 p-5 sm:grid-cols-2">
            <DField label="UPI ID" hint="e.g. yourname@okhdfcbank. Customers pay you straight from the bill."><DInput value={f.upi} onChange={(e) => setF({ ...f, upi: e.target.value })} placeholder="name@bank" disabled={disabled} /></DField>
            <div><p className="mb-2 text-sm font-medium">Print a QR on bills</p><div className="flex gap-2"><Chip active={f.qr} disabled={disabled} onClick={() => setF({ ...f, qr: true })}>Yes</Chip><Chip active={!f.qr} disabled={disabled} onClick={() => setF({ ...f, qr: false })}>No</Chip></div>
              <p className="mt-2 text-xs text-muted">The QR opens a UPI app with your ID and the amount still due. It is left off paid bills and when no UPI ID is set.</p></div>
          </div>
        </Panel>
        <FormFooter><Button size="sm" disabled={disabled || busy} onClick={onSave}>{busy ? "Saving…" : "Save changes"}</Button></FormFooter>
      </div>
      <div className="lg:col-span-2"><div className="sticky top-20 space-y-3"><p className="text-sm font-medium">Preview</p><PdfPreview url="/api/v1/settings/bill-sample-pdf" body={{ templateKey: f.template, accentColor: f.accent, showUpiQr: f.qr, logoId: f.logo, signatureId: f.sig, upiId: clean(f.upi), terms: clean(f.terms), footer: clean(f.footer), declaration: clean(f.declaration) }} />
          <p className="text-xs text-muted">A sample with your business details, drawn exactly like a real bill.</p></div></div>
    </div>
  );
}

export default function BillSettings() {
  return (
    <>
      <PageHeader title="Bills & template" description="How your bills look and how they are numbered." />
      <SettingsLoader>{(s, save, disabled, busy) => (<>{disabled && <OwnerNotice what="bill settings" />}<Form s={s} save={save} disabled={disabled} busy={busy} /></>)}</SettingsLoader>
    </>
  );
}
