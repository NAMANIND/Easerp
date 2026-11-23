"use client";
import { useMe } from "@/shared/use-me";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import { useSettings } from "@/features/settings/hooks";
import { api, ApiError } from "@/shared/api-client";
import { isoDate } from "@/shared/dates";
import { checkGstin, STATE_CODES } from "@/shared/gst";
import { shipToForm, shipToPayload, shipToProblem, type ShipToForm } from "@/shared/ship-to";
import { DField, DInput, DSelect, DTextarea, Toggle } from "@/ui/desktop/controls";
import { Panel } from "@/ui/desktop/page";
import { toast } from "@/ui/mobile/toast";
import { Button } from "@/ui/primitives/button";
import { useBillingMutation, useCatalog, useChallans, useLastRates } from "../hooks";
import { blankLine, isValidLine, paiseToRupees, pricingBody, type DiscountMode, type EditExtra, type EditLine } from "../mobile/edit-helpers";
import type { BillFull, BillPreviewResult } from "../types";
import { BillPaper, type PaperData } from "./bill-paper";
import { CustomerPicker, useCustomerInfo, useDebounced } from "./common";

const GST = ["", "0", "5", "12", "18", "28"];
const TEMPLATES = [["classic", "Classic"], ["modern", "Modern"], ["compact", "Compact"]] as const;
const ACCENTS = ["#0f766e", "#1d4ed8", "#7c3aed", "#be123c", "#b45309", "#0f172a"];
const num = (set: (v: string) => void, dec = 2) => (e: React.ChangeEvent<HTMLInputElement>) => new RegExp(`^\\d*(\\.\\d{0,${dec}})?$`).test(e.target.value) && set(e.target.value);
const cell = "h-9 w-full rounded-md border border-border bg-bg px-2 text-sm outline-none focus:border-brand focus:ring-1 focus:ring-brand/30";

interface Props { bill?: BillFull; presetCustomer?: string; presetMode?: "challans" | "free" }

/**
 * The bill editor: form on the left, a live paper preview on the right. Used to make a bill (from challans or
 * from scratch) and to edit an existing one. Nothing is saved until you press Save.
 */
export function BillEditor({ bill, presetCustomer, presetMode }: Props) {
  const router = useRouter();
  const editing = !!bill;
  const { data: settings } = useSettings();
  const { data: me } = useMe();
  const { data: catalog } = useCatalog();
  const [customer, setCustomer] = useState<{ id: string; name: string } | null>(bill ? bill.customer : presetCustomer ? { id: presetCustomer, name: "" } : null);
  const { data: cDetail } = useCustomerInfo(customer?.id ?? null);
  const { data: lastRates } = useLastRates(customer?.id ?? null);
  const hasGstin = !!settings?.gstin;
  const [typePick, setTypePick] = useState<"GST_INVOICE" | "SIMPLE" | null>(bill?.type ?? null);
  const type = typePick ?? (settings && !hasGstin ? "SIMPLE" : "GST_INVOICE");
  const gst = type === "GST_INVOICE";
  const needsGstin = gst && !!settings && !hasGstin;

  const [source, setSource] = useState<"challans" | "free">(presetMode ?? (presetCustomer ? "challans" : "free"));
  const { data: openChallans } = useChallans(!editing && source === "challans" ? customer?.id ?? null : null, "OPEN");
  const [challanIds, setChallanIds] = useState<string[]>(bill?.challans.map((c) => c.id) ?? []);
  const [number, setNumber] = useState(bill?.number ?? "");
  const [date, setDate] = useState(bill ? bill.date.slice(0, 10) : isoDate());
  const [dueDate, setDueDate] = useState(bill ? bill.dueDate.slice(0, 10) : "");
  const [place, setPlace] = useState(bill?.placeOfSupply ?? "");
  const [lines, setLines] = useState<(EditLine & { challanId?: string })[]>(bill
    ? bill.items.map((i) => ({ description: i.description, hsn: i.hsn ?? "", qty: String(Number(i.qty)), unit: i.unit, rate: paiseToRupees(i.rate), discountPct: i.discountPct != null ? String(Number(i.discountPct)) : "", gstRate: i.gstRate != null ? String(Number(i.gstRate)) : "" }))
    : [blankLine()]);
  const [mode, setMode] = useState<DiscountMode>(bill ? (bill.discountPct != null ? "pct" : BigInt(bill.discountAmt) > 0n ? "amt" : "none") : "none");
  const [discount, setDiscount] = useState(bill ? (bill.discountPct != null ? String(Number(bill.discountPct)) : BigInt(bill.discountAmt) > 0n ? paiseToRupees(bill.discountAmt) : "") : "");
  const [extras, setExtras] = useState<EditExtra[]>((bill?.extraCharges ?? []).map((x) => ({ label: x.label, amount: paiseToRupees(x.amount), gstRate: x.gstRate != null ? String(x.gstRate) : "" })));
  const [roundOff, setRoundOff] = useState(bill ? BigInt(bill.roundOff) !== 0n || BigInt(bill.total) % 100n === 0n : true);
  const [merge, setMerge] = useState(bill?.mergeItems ?? true);
  const [poNo, setPoNo] = useState(bill?.poNo ?? "");
  const [vehicle, setVehicle] = useState(bill?.vehicleNo ?? "");
  const [eway, setEway] = useState(bill?.ewayBillNo ?? "");
  const [reverse, setReverse] = useState(bill?.reverseCharge ?? false);
  const [ship, setShip] = useState<ShipToForm>(shipToForm(bill?.shipToSnapshot));
  const [notes, setNotes] = useState(bill?.notes ?? "");
  const [terms, setTerms] = useState(bill?.terms ?? "");
  const [template, setTemplate] = useState(bill?.templateKey ?? settings?.defaultTemplate ?? "classic");
  const [accent, setAccent] = useState(bill?.accentColor ?? settings?.accentColor ?? "#0f766e");

  const pricing = pricingBody({ lines, mode, discount, extras, roundOff, placeOfSupply: place, gst });
  const valid = lines.some(isValidLine);
  const debounced = useDebounced(JSON.stringify({ customerId: customer?.id, type, ...pricing }), 350);
  const preview = useQuery({
    queryKey: ["bill-preview-d", debounced], enabled: valid && !!customer?.id, placeholderData: keepPreviousData,
    queryFn: () => api.post<BillPreviewResult>("/api/v1/bills/preview", JSON.parse(debounced)),
  });
  const p = preview.data;
  const setLine = (i: number, patch: Partial<EditLine>) => setLines((ls) => ls.map((l, j) => (j === i ? { ...l, ...patch } : l)));

  /** Typing an item name that matches your item list fills unit, HSN, GST % and the customer's last rate. */
  function describe(i: number, text: string) {
    const c = catalog?.find((x) => x.name.toLowerCase() === text.trim().toLowerCase());
    if (!c) return setLine(i, { description: text });
    const last = lastRates?.find((r) => r.name.toLowerCase() === c.name.toLowerCase());
    const rate = last?.rate ?? c.defaultRate;
    setLines((ls) => ls.map((l, j) => (j === i ? { ...l, description: text, unit: last?.unit ?? c.unit, hsn: c.hsn ?? l.hsn, gstRate: c.gstRate != null ? String(Number(c.gstRate)) : l.gstRate, rate: l.rate || (rate ? paiseToRupees(rate) : "") } : l)));
  }

  /** Tick or untick an open challan: its lines are added to / removed from the bill. */
  async function toggleChallan(id: string) {
    if (challanIds.includes(id)) {
      setChallanIds((s) => s.filter((x) => x !== id));
      setLines((ls) => { const next = ls.filter((l) => l.challanId !== id); return next.length ? next : [blankLine()]; });
      return;
    }
    try {
      const c = await api.get<{ items: { name: string; qty: string; unit: string; rate: string }[] }>(`/api/v1/challans/${id}`);
      const added = c.items.map((it) => ({ ...blankLine(), challanId: id, description: it.name, qty: String(Number(it.qty)), unit: it.unit, rate: paiseToRupees(it.rate) }));
      setChallanIds((s) => [...s, id]);
      setLines((ls) => [...ls.filter((l) => l.description || l.rate), ...added]);
    } catch { toast("Could not load that challan", { tone: "error" }); }
  }

  const body = {
    date, ...(dueDate ? { dueDate } : {}), mergeItems: merge, notes: notes.trim() || null, terms: terms.trim() || null, templateKey: template, accentColor: accent,
    ...(gst ? { poNo: poNo.trim() || null, vehicleNo: vehicle.trim() || null, ewayBillNo: eway.trim() || null, reverseCharge: reverse, shipTo: shipToPayload(ship) } : {}),
    ...pricing,
  };
  const save = useBillingMutation(() => editing
    ? api.patch<{ id: string }>(`/api/v1/bills/${bill!.id}`, { number: number.trim() || undefined, ...body })
    : api.post<{ id: string }>("/api/v1/bills", { customerId: customer!.id, type, ...(challanIds.length ? { challanIds } : {}), ...body }));
  const shipProblem = gst ? shipToProblem(shipToPayload(ship)) : null;
  const canSave = !!customer && valid && !!p && !save.isPending && !needsGstin && !shipProblem && (!editing || !!number.trim());
  const doSave = () => save.mutate(undefined as never, {
    onSuccess: (b) => { if (editing) toast("Bill saved"); router.replace(`/billing/bills/${(b as { id: string }).id}`); },
    onError: (e) => toast(e instanceof ApiError ? (e.fields ? Object.values(e.fields)[0]! : e.message) : "Could not save", { tone: "error" }),
  });

  const paper: PaperData = {
    type, number: number || (editing ? bill!.number : "New bill"), date, dueDate: dueDate || undefined, templateKey: template, accentColor: accent,
    supplier: { name: settings?.legalName || me?.org.name || "Your business", address: settings?.address, gstin: settings?.gstin },
    buyer: customer ? { name: cDetail?.name ?? customer.name, address: cDetail?.address, gstin: cDetail?.gstin } : null,
    shipTo: gst ? shipToPayload(ship) : null,
    lines: lines.filter((l) => l.description || l.rate).map((l) => ({ description: l.description, hsn: l.hsn, qty: l.qty || "0", unit: l.unit.trim() || "pcs", rate: Number(l.rate || 0), discountPct: Number(l.discountPct || 0), gstRate: l.gstRate === "" ? null : Number(l.gstRate) })),
    extras: extras.filter((x) => x.label && Number(x.amount) > 0).map((x) => ({ label: x.label, amount: Number(x.amount) })),
    totals: p ? { taxMode: p.taxMode, discountAmt: p.discountAmt, taxableValue: p.taxableValue, cgst: p.cgst, sgst: p.sgst, igst: p.igst, roundOff: p.roundOff, total: p.total, amountInWords: p.amountInWords } : null,
    notes, terms, placeOfSupply: place ? STATE_CODES[place] : undefined, poNo, vehicleNo: vehicle, ewayBillNo: eway,
  };

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_460px]">
      <div className="space-y-5">
        <Panel title="Bill to">
          <div className="grid gap-4 p-5 sm:grid-cols-2">
            {editing ? <div><p className="mb-1.5 text-sm font-medium">Customer</p><p className="flex h-10 items-center text-sm font-semibold">{bill!.customer.name}</p></div> : <CustomerPicker value={customer?.name ? customer : customer && cDetail ? { id: customer.id, name: cDetail.name } : customer} onChange={(c) => { setCustomer(c); setChallanIds([]); setLines([blankLine()]); }} autoFocus={!presetCustomer} />}
            <DField label="Type">
              <div className="inline-flex h-10 rounded-lg bg-surface p-0.5 text-sm font-medium">
                {([["GST_INVOICE", "GST invoice"], ["SIMPLE", "Simple bill"]] as const).map(([v, l]) => <button key={v} type="button" disabled={editing} onClick={() => setTypePick(v)} className={`rounded-md px-4 ${type === v ? "bg-bg shadow-sm" : "text-muted"} disabled:opacity-60`}>{l}</button>)}
              </div>
            </DField>
            {needsGstin && <p className="rounded-lg bg-amber-50 px-3 py-2.5 text-sm text-warning sm:col-span-2">Set your company&apos;s GSTIN once in <Link href="/settings/business" className="font-semibold underline">Settings → Business</Link> to make GST invoices. Until then, use a simple bill.</p>}
            {editing && <DField label="Bill number"><DInput value={number} onChange={(e) => setNumber(e.target.value)} /></DField>}
            <DField label="Date"><DInput type="date" value={date} onChange={(e) => setDate(e.target.value)} /></DField>
            <DField label="Due date" hint="Blank uses the customer's credit days"><DInput type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} /></DField>
            {gst && (
              <DField label="Place of supply"><DSelect value={place} onChange={(e) => setPlace(e.target.value)}><option value="">Customer&apos;s state</option>{Object.entries(STATE_CODES).map(([c, n]) => <option key={c} value={c}>{n}</option>)}</DSelect></DField>
            )}
          </div>
        </Panel>

        {!editing && customer && (
          <Panel title="Challans" action={<div className="inline-flex rounded-lg bg-surface p-0.5 text-sm font-medium">{([["challans", "From challans"], ["free", "Type items"]] as const).map(([v, l]) => <button key={v} onClick={() => setSource(v)} className={`rounded-md px-3 py-1 ${source === v ? "bg-bg shadow-sm" : "text-muted"}`}>{l}</button>)}</div>}>
            {source === "challans" ? (
              <ul className="divide-y divide-border">
                {openChallans?.map((c) => (
                  <li key={c.id}><label className="flex cursor-pointer items-center gap-3 px-5 py-3 text-sm hover:bg-surface/60">
                    <input type="checkbox" checked={challanIds.includes(c.id)} onChange={() => toggleChallan(c.id)} className="size-4 accent-[var(--color-brand)]" />
                    <span className="flex-1 font-medium">Challan {c.bookNo}/{c.billNo}</span><span className="text-muted">{new Date(c.date).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</span>
                    <span className="w-24 text-right font-semibold tabular-nums">₹{(Number(c.total) / 100).toLocaleString("en-IN")}</span>
                  </label></li>
                ))}
                {openChallans?.length === 0 && <li className="px-5 py-8 text-center text-sm text-muted">No open challans for this customer. Switch to “Type items”.</li>}
              </ul>
            ) : <p className="px-5 py-4 text-sm text-muted">Type the items below. No challan is needed.</p>}
          </Panel>
        )}

        <Panel title="Items" action={<Button size="sm" variant="outline" onClick={() => setLines([...lines, blankLine()])}><Plus size={15} />Add item</Button>}>
          <datalist id="catalog-names">{catalog?.map((c) => <option key={c.id} value={c.name} />)}</datalist>
          <div className="overflow-x-auto p-3">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="text-left text-xs font-semibold uppercase tracking-wide text-muted"><tr><th className="px-1 pb-2">Description</th>{gst && <th className="w-20 px-1 pb-2">HSN</th>}<th className="w-16 px-1 pb-2">Qty</th><th className="w-32 px-1 pb-2">Unit</th><th className="w-24 px-1 pb-2">Rate ₹</th><th className="w-16 px-1 pb-2">Disc %</th>{gst && <th className="w-20 px-1 pb-2">GST %</th>}<th className="w-8" /></tr></thead>
              <tbody>
                {lines.map((l, i) => (
                  <tr key={i}>
                    <td className="px-1 py-1"><input className={cell} list="catalog-names" value={l.description} placeholder="Item or service" onChange={(e) => describe(i, e.target.value)} /></td>
                    {gst && <td className="px-1 py-1"><input className={cell} value={l.hsn} inputMode="numeric" onChange={(e) => setLine(i, { hsn: e.target.value })} /></td>}
                    <td className="px-1 py-1"><input className={cell} value={l.qty} inputMode="decimal" onChange={num((v) => setLine(i, { qty: v }), 3)} /></td>
                    <td className="px-1 py-1"><input className={cell} placeholder="pcs (Optional)" value={l.unit} onChange={(e) => setLine(i, { unit: e.target.value })} /></td>
                    <td className="px-1 py-1"><input className={cell} value={l.rate} inputMode="decimal" onChange={num((v) => setLine(i, { rate: v }))}
                      onKeyDown={(e) => { if (e.key === "Enter" && i === lines.length - 1) { e.preventDefault(); setLines([...lines, blankLine()]); } }} /></td>
                    <td className="px-1 py-1"><input className={cell} value={l.discountPct} inputMode="decimal" onChange={(e) => /^\d{0,3}(\.\d{0,2})?$/.test(e.target.value) && Number(e.target.value || 0) <= 100 && setLine(i, { discountPct: e.target.value })} /></td>
                    {gst && <td className="px-1 py-1"><DSelect className="h-9" value={l.gstRate} onChange={(e) => setLine(i, { gstRate: e.target.value })}>{GST.map((r) => <option key={r} value={r}>{r === "" ? "—" : `${r}%`}</option>)}</DSelect></td>}
                    <td className="px-1 py-1">{lines.length > 1 && <button aria-label="Remove item" onClick={() => { const rm = lines[i]; setLines(lines.filter((_, j) => j !== i)); if (rm?.challanId && !lines.some((x, j) => j !== i && x.challanId === rm.challanId)) setChallanIds((s) => s.filter((x) => x !== rm.challanId)); }} className="grid size-8 place-items-center rounded-md text-muted hover:bg-surface hover:text-danger"><Trash2 size={15} /></button>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>

        <div className="grid gap-5 md:grid-cols-2">
          <Panel title="Discount & charges">
            <div className="space-y-4 p-5">
              <DField label="Discount on the whole bill">
                <div className="flex gap-2">
                  <DSelect value={mode} onChange={(e) => { setMode(e.target.value as DiscountMode); if (e.target.value === "none") setDiscount(""); }} className="w-32"><option value="none">None</option><option value="pct">Percent %</option><option value="amt">Amount ₹</option></DSelect>
                  {mode !== "none" && <DInput value={discount} inputMode="decimal" onChange={num(setDiscount)} placeholder={mode === "pct" ? "5" : "500"} />}
                </div>
              </DField>
              <div className="space-y-2">
                <p className="text-sm font-medium">Extra charges</p>
                {extras.map((x, i) => (
                  <div key={i} className="flex gap-2">
                    <DInput placeholder="Transport…" value={x.label} onChange={(e) => setExtras(extras.map((y, j) => (j === i ? { ...y, label: e.target.value } : y)))} />
                    <DInput placeholder="₹" className="w-24" inputMode="decimal" value={x.amount} onChange={num((v) => setExtras(extras.map((y, j) => (j === i ? { ...y, amount: v } : y))))} />
                    {gst && <DSelect className="w-20" value={x.gstRate} onChange={(e) => setExtras(extras.map((y, j) => (j === i ? { ...y, gstRate: e.target.value } : y)))}>{GST.map((r) => <option key={r} value={r}>{r === "" ? "GST" : `${r}%`}</option>)}</DSelect>}
                    <button aria-label="Remove charge" onClick={() => setExtras(extras.filter((_, j) => j !== i))} className="grid size-10 shrink-0 place-items-center text-muted hover:text-danger"><Trash2 size={15} /></button>
                  </div>
                ))}
                <Button size="sm" variant="outline" onClick={() => setExtras([...extras, { label: "", amount: "", gstRate: "" }])}><Plus size={15} />Add charge</Button>
              </div>
              <div className="flex items-center justify-between"><span className="text-sm">Round off to the nearest rupee</span><Toggle checked={roundOff} onChange={setRoundOff} label="Round off" /></div>
              {bill && bill.challans.length > 0 && <div className="flex items-center justify-between"><span className="text-sm">Merge same items from challans</span><Toggle checked={merge} onChange={setMerge} label="Merge same items" /></div>}
            </div>
          </Panel>
          <Panel title="Details">
            <div className="space-y-4 p-5">
              {gst && <div className="grid grid-cols-3 gap-2"><DField label="PO no."><DInput value={poNo} onChange={(e) => setPoNo(e.target.value)} /></DField><DField label="Vehicle"><DInput value={vehicle} onChange={(e) => setVehicle(e.target.value)} /></DField><DField label="E-way bill"><DInput value={eway} onChange={(e) => setEway(e.target.value)} /></DField></div>}
              {gst && (
                <div className="space-y-3 rounded-lg border border-border p-4">
                  <div className="flex items-center justify-between"><div><p className="text-sm font-medium">Reverse charge</p><p className="text-xs text-muted">The buyer pays the GST instead of you</p></div><Toggle checked={reverse} onChange={setReverse} label="Reverse charge" /></div>
                  <div className="flex items-center justify-between border-t border-border pt-3"><div><p className="text-sm font-medium">Deliver to the buyer&apos;s address</p><p className="text-xs text-muted">Turn off to print a different ship-to</p></div><Toggle checked={ship.same} onChange={(v) => setShip({ ...ship, same: v })} label="Ship to the buyer's address" /></div>
                  {!ship.same && (
                    <div className="grid gap-3 sm:grid-cols-2">
                      <DField label="Deliver to (name)"><DInput value={ship.name} onChange={(e) => setShip({ ...ship, name: e.target.value })} /></DField>
                      <DField label="Delivery GSTIN (optional)" error={ship.gstin.length === 15 && !checkGstin(ship.gstin.toUpperCase()).valid ? "Not a valid GSTIN" : undefined}><DInput value={ship.gstin} maxLength={15} onChange={(e) => setShip({ ...ship, gstin: e.target.value.toUpperCase() })} /></DField>
                      <DField label="Delivery address" className="sm:col-span-2"><DTextarea rows={2} value={ship.address} onChange={(e) => setShip({ ...ship, address: e.target.value })} /></DField>
                      <DField label="Delivery state"><DSelect value={ship.stateCode} onChange={(e) => setShip({ ...ship, stateCode: e.target.value })}><option value="">Same as the GSTIN or buyer</option>{Object.entries(STATE_CODES).map(([c, n]) => <option key={c} value={c}>{n}</option>)}</DSelect></DField>
                      {shipProblem && <p role="alert" className="self-end pb-2 text-sm text-danger">{shipProblem}</p>}
                    </div>
                  )}
                </div>
              )}
              <DField label="Notes"><DTextarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} /></DField>
              <DField label="Terms for this bill" hint="Blank uses your default terms"><DTextarea rows={3} value={terms} onChange={(e) => setTerms(e.target.value)} /></DField>
            </div>
          </Panel>
        </div>
      </div>

      <aside className="space-y-4 xl:sticky xl:top-20 xl:self-start">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-lg bg-surface p-0.5 text-sm font-medium">{TEMPLATES.map(([v, l]) => <button key={v} onClick={() => setTemplate(v)} className={`rounded-md px-3 py-1.5 ${template === v ? "bg-bg shadow-sm" : "text-muted"}`}>{l}</button>)}</div>
          <div className="flex gap-1.5" role="radiogroup" aria-label="Accent colour">{ACCENTS.map((c) => <button key={c} role="radio" aria-checked={accent === c} aria-label={c} onClick={() => setAccent(c)} className={`size-6 rounded-full ring-offset-2 ${accent === c ? "ring-2 ring-ink" : ""}`} style={{ background: c }} />)}</div>
        </div>
        <BillPaper d={paper} />
        {gst && p && <p className="rounded-lg bg-brand-soft px-3 py-2 text-xs font-medium text-brand">{p.rule}</p>}
        <div className="flex items-center justify-between rounded-xl border border-border bg-bg p-4">
          <div><p className="text-xs text-muted">Total</p><p className="text-2xl font-bold tabular-nums">{p ? `₹${(Number(p.total) / 100).toLocaleString("en-IN", { minimumFractionDigits: 2 })}` : "—"}</p></div>
          <div className="flex gap-2"><Button size="sm" variant="outline" onClick={() => router.back()}>Cancel</Button><Button size="sm" disabled={!canSave} onClick={doSave}>{editing ? "Save changes" : "Create bill"}</Button></div>
        </div>
        {!valid && <p className="text-center text-xs text-muted">Add at least one item with a quantity and rate.</p>}
      </aside>
    </div>
  );
}
