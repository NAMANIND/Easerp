"use client";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { FormFooter, OwnerNotice, SettingsLoader, api, textarea } from "@/features/settings/desktop/kit";
import { useNumbering, type Settings } from "@/features/settings/hooks";
import { cn } from "@/ui/cn";
import { DField, DInput } from "@/ui/desktop/controls";
import { PageHeader, Panel } from "@/ui/desktop/page";
import { Button } from "@/ui/primitives/button";
import { Chip } from "@/ui/primitives/chip";

const TEMPLATES = [["classic", "Classic"], ["modern", "Modern"], ["compact", "Compact"]] as const;
const ACCENTS = ["#0f766e", "#1d4ed8", "#7c3aed", "#be123c", "#b45309", "#0f172a"];
const GST = ["0", "5", "12", "18", "28"];

/** A small stand-in for a bill so the choice is visible. */
function MiniBill({ template, accent, name }: { template: string; accent: string; name: string }) {
  const classic = template === "classic";
  const row = template === "modern" ? "py-2.5" : template === "compact" ? "py-0.5" : "py-1.5";
  return (
    <div className={cn("overflow-hidden border bg-white text-[10px] shadow-sm", classic ? "rounded-sm border-slate-700" : "rounded-lg border-border")}>
      <div className={cn("flex items-start justify-between p-3", template === "modern" && "p-4", classic && "border-b border-slate-700")} style={{ borderColor: classic ? undefined : accent, background: template === "modern" ? accent : undefined, color: template === "modern" ? "#fff" : undefined }}>
        <div><p className={cn("font-bold", template === "compact" ? "text-[11px]" : "text-sm")}>TAX INVOICE</p><p className="opacity-70">INV-0001 · 22 Nov 2026</p></div>
        <p className="font-bold">{name || "Your business"}</p>
      </div>
      <div className="flex px-3 py-1.5 font-bold" style={classic ? { borderBlock: "1px solid #334155" } : { background: accent, color: "#fff" }}><span className="flex-1">Item</span><span>Amount</span></div>
      {[["Cement 50kg × 10", "₹4,864.00"], ["Sand × 2.5 ton", "₹3,000.00"]].map(([a, b]) => <div key={a} className={cn("flex px-3", row, !classic && "border-b border-border/70")}><span className="flex-1">{a}</span><span>{b}</span></div>)}
      {classic && <div className="h-16" />}
      <p className={cn("px-3 py-2 text-right text-xs font-bold", classic && "border-t border-slate-700")} style={{ color: accent }}>Total ₹7,864.00</p>
    </div>
  );
}

function Form({ s, save, disabled, busy }: { s: Settings; save: (p: Record<string, unknown>) => Promise<boolean>; disabled: boolean; busy: boolean }) {
  const qc = useQueryClient();
  const { data: series } = useNumbering();
  const bill = series?.find((x) => x.key === "BILL");
  const [f, setF] = useState({ template: s.defaultTemplate, accent: s.accentColor, credit: String(s.defaultCreditDays), tax: s.defaultTaxRate ? String(Number(s.defaultTaxRate)) : "", terms: s.billTerms ?? "", footer: s.billFooter ?? "", declaration: s.billDeclaration ?? "", upi: s.upiId ?? "", qr: s.showUpiQr !== false });
  const [prefix, setPrefix] = useState<string | null>(null);
  const [next, setNext] = useState<string | null>(null);
  const nPrefix = prefix ?? bill?.prefix ?? "";
  const nNext = next ?? String(bill?.next ?? "");
  const example = `${nPrefix}${nNext.padStart(bill?.padding ?? 4, "0")}`;
  const clean = (v: string) => (v.trim() ? v.trim() : null);

  async function onSave() {
    const ok = await save({ defaultTemplate: f.template, accentColor: f.accent, defaultCreditDays: Number(f.credit) || 0, defaultTaxRate: f.tax === "" ? null : Number(f.tax), billTerms: clean(f.terms), billFooter: clean(f.footer), billDeclaration: clean(f.declaration), upiId: clean(f.upi), showUpiQr: f.qr });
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
            <p className="text-xs text-muted">New bills start with this look. You can still change one bill&apos;s look on the bill itself. Logo and signature upload are not available yet.</p>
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
      <div className="lg:col-span-2"><div className="sticky top-20 space-y-3"><p className="text-sm font-medium">Preview</p><MiniBill template={f.template} accent={f.accent} name={s.legalName ?? ""} /></div></div>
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
