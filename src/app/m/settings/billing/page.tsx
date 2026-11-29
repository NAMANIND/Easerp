"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useNumbering, type Settings } from "@/features/settings/hooks";
import { SaveBar, SettingsScreen } from "@/features/settings/mobile/settings-form";
import { api } from "@/shared/api-client";
import { useQueryClient } from "@tanstack/react-query";
import { AppBar } from "@/ui/mobile/app-bar";
import { Chip } from "@/ui/primitives/chip";
import { Field, Input } from "@/ui/primitives/input";
import { Sheet } from "@/ui/primitives/sheet";
import { PdfPreview } from "@/features/billing/pdf-preview";
import { Button } from "@/ui/primitives/button";
import { PhotoField } from "@/features/uploads/photo-field";

const TEMPLATES = [["classic", "Classic"], ["modern", "Modern"], ["compact", "Compact"]] as const;
const ACCENTS = ["#0f766e", "#1d4ed8", "#7c3aed", "#be123c", "#b45309", "#0f172a"];
const GST = ["0", "5", "12", "18", "28"];
const area = "w-full rounded-xl border border-border bg-bg px-4 py-3 text-base outline-none placeholder:text-muted/60 focus:border-brand focus:ring-2 focus:ring-brand/20";
const Label = ({ children }: { children: React.ReactNode }) => <p className="mb-2 text-sm font-medium text-muted">{children}</p>;

function Form({ s, save, disabled, busy }: { s: Settings; save: (p: Record<string, unknown>) => Promise<boolean>; disabled: boolean; busy: boolean }) {
  const router = useRouter();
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
  const [previewing, setPreviewing] = useState(false);

  async function onSave() {
    const ok = await save({ defaultTemplate: f.template, accentColor: f.accent, defaultCreditDays: Number(f.credit) || 0, defaultTaxRate: f.tax === "" ? null : Number(f.tax), billTerms: clean(f.terms), billFooter: clean(f.footer), billDeclaration: clean(f.declaration), upiId: clean(f.upi), showUpiQr: f.qr, logoId: f.logo, signatureId: f.sig });
    if (!ok) return;
    if (bill && (prefix !== null || next !== null)) {
      await api.patch("/api/v1/settings/numbering", { key: "BILL", prefix: nPrefix, next: Number(nNext) || bill.next });
      qc.invalidateQueries({ queryKey: ["numbering"] });
    }
    router.back();
  }

  return (
    <>
      <main className="space-y-6 px-4 pb-32">
        <div><Label>Default look</Label>
          <div className="mb-3 flex gap-2">{TEMPLATES.map(([v, l]) => <Chip key={v} active={f.template === v} disabled={disabled} onClick={() => setF({ ...f, template: v })}>{l}</Chip>)}</div>
          <div className="flex items-center gap-3">{ACCENTS.map((c) => <button key={c} aria-label={c} disabled={disabled} onClick={() => setF({ ...f, accent: c })} className={`size-9 rounded-full ring-offset-2 ${f.accent === c ? "ring-2 ring-ink" : ""}`} style={{ background: c }} />)}</div>
          <p className="mt-2 text-xs text-muted">New bills start with this. You can still change one bill&apos;s look on the bill itself.</p>
          <Button variant="outline" full className="mt-3" onClick={() => setPreviewing(true)}>See a sample bill</Button></div>

        <PhotoField purpose="logo" label="Company logo" hint="JPG or PNG. Printed at the top of the bill." value={f.logo} onChange={(id) => setF({ ...f, logo: id })} disabled={disabled} />
        <PhotoField purpose="signature" label="Signature" hint="A photo of your signature on white paper. Printed above 'Authorised signatory' at the bottom right. Old bills keep what they had when they were made." value={f.sig} onChange={(id) => setF({ ...f, sig: id })} disabled={disabled} />

        <div><Label>Bill numbering</Label>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Prefix"><Input value={nPrefix} onChange={(e) => setPrefix(e.target.value)} disabled={disabled} /></Field>
            <Field label="Next number"><Input value={nNext} onChange={(e) => /^\d*$/.test(e.target.value) && setNext(e.target.value)} inputMode="numeric" disabled={disabled} /></Field>
          </div>
          <p className="mt-2 text-xs text-muted">Next bill will be <b className="text-ink">{example}</b>. Change the number only if you are continuing an existing series.</p></div>

        <Field label="Credit days (due date = bill date + this)"><Input value={f.credit} onChange={(e) => /^\d*$/.test(e.target.value) && setF({ ...f, credit: e.target.value })} inputMode="numeric" disabled={disabled} /></Field>

        <div><Label>Default GST % for items without one</Label>
          <div className="flex flex-wrap gap-2"><Chip active={f.tax === ""} disabled={disabled} onClick={() => setF({ ...f, tax: "" })}>None</Chip>{GST.map((r) => <Chip key={r} active={f.tax === r} disabled={disabled} onClick={() => setF({ ...f, tax: r })}>{r}%</Chip>)}</div></div>

        <div><Field label="UPI ID (customers pay from the bill)"><Input value={f.upi} onChange={(e) => setF({ ...f, upi: e.target.value })} placeholder="name@bank" autoCapitalize="none" disabled={disabled} /></Field>
          <div className="mt-3"><Label>Print a QR on bills</Label><div className="flex gap-2"><Chip active={f.qr} disabled={disabled} onClick={() => setF({ ...f, qr: true })}>Yes</Chip><Chip active={!f.qr} disabled={disabled} onClick={() => setF({ ...f, qr: false })}>No</Chip></div></div>
          <p className="mt-2 text-xs text-muted">Scanning opens a UPI app with your ID and the amount still due. Not printed on paid bills or when no UPI ID is set.</p></div>

        <Field label="Terms (printed on bills)"><textarea rows={3} value={f.terms} onChange={(e) => setF({ ...f, terms: e.target.value })} disabled={disabled} className={area} /></Field>
        <Field label="Declaration"><textarea rows={2} value={f.declaration} onChange={(e) => setF({ ...f, declaration: e.target.value })} disabled={disabled} className={area} /></Field>
        <Field label="Footer line"><Input value={f.footer} onChange={(e) => setF({ ...f, footer: e.target.value })} disabled={disabled} /></Field>
        
      </main>
      <SaveBar disabled={disabled} busy={busy} onClick={onSave} />
      <Sheet open={previewing} onClose={() => setPreviewing(false)} title="Sample bill">
        {previewing && <div className="space-y-2"><PdfPreview url="/api/v1/settings/bill-sample-pdf" debounceMs={0} body={{ templateKey: f.template, accentColor: f.accent, showUpiQr: f.qr, logoId: f.logo, signatureId: f.sig, upiId: clean(f.upi), terms: clean(f.terms), footer: clean(f.footer), declaration: clean(f.declaration) }} /><p className="text-center text-xs text-muted">A sample with your business details, drawn exactly like a real bill.</p></div>}
      </Sheet>
    </>
  );
}

export default function BillSettings() {
  return (
    <>
      <AppBar back title="Bills & template" />
      <SettingsScreen>{(s, save, disabled, busy) => <Form s={s} save={save} disabled={disabled} busy={busy} />}</SettingsScreen>
    </>
  );
}
