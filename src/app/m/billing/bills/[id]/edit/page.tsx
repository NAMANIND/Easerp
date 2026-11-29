"use client";
import { Select } from "@/ui/primitives/select";
import { use, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import { useBill, useBillingMutation } from "@/features/billing/hooks";
import { blankLine, isValidLine, paiseToRupees, pricingBody, type DiscountMode, type EditExtra, type EditLine } from "@/features/billing/mobile/edit-helpers";
import type { BillFull, BillPreviewResult } from "@/features/billing/types";
import { api, ApiError } from "@/shared/api-client";
import { checkGstin, STATE_CODES } from "@/shared/gst";
import { shipToForm, shipToPayload, shipToProblem, type ShipToForm } from "@/shared/ship-to";
import { AppBar } from "@/ui/mobile/app-bar";
import { ListSkeleton } from "@/ui/mobile/list";
import { Amount } from "@/ui/mobile/money";
import { toast } from "@/ui/mobile/toast";
import { Button } from "@/ui/primitives/button";
import { Chip } from "@/ui/primitives/chip";
import { Field, Input } from "@/ui/primitives/input";
import { Sheet } from "@/ui/primitives/sheet";
import { PdfPreview } from "@/features/billing/pdf-preview";

const GST = ["0", "5", "12", "18", "28"];
const money = (set: (v: string) => void) => (e: React.ChangeEvent<HTMLInputElement>) => /^\d*(\.\d{0,2})?$/.test(e.target.value) && set(e.target.value);
const Label = ({ children }: { children: React.ReactNode }) => <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">{children}</p>;
const area = "w-full rounded-xl border border-border bg-bg px-4 py-3 text-base outline-none focus:border-brand focus:ring-2 focus:ring-brand/20";

function useDebounced<T>(value: T, ms: number) {
  const [v, setV] = useState(value);
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return v;
}
const day = (iso: string) => iso.slice(0, 10);

function EditForm({ bill }: { bill: BillFull }) {
  const router = useRouter();
  const gst = bill.type === "GST_INVOICE";
  const [number, setNumber] = useState(bill.number);
  const [date, setDate] = useState(day(bill.date));
  const [dueDate, setDueDate] = useState(day(bill.dueDate));
  const [place, setPlace] = useState(bill.placeOfSupply ?? "");
  const [lines, setLines] = useState<EditLine[]>(bill.items.map((i) => ({
    description: i.description, hsn: i.hsn ?? "", qty: String(Number(i.qty)), unit: i.unit, rate: paiseToRupees(i.rate),
    discountPct: i.discountPct != null ? String(Number(i.discountPct)) : "", gstRate: i.gstRate != null ? String(Number(i.gstRate)) : "",
  })));
  const [mode, setMode] = useState<DiscountMode>(bill.discountPct != null ? "pct" : BigInt(bill.discountAmt) > 0n ? "amt" : "none");
  const [discount, setDiscount] = useState(bill.discountPct != null ? String(Number(bill.discountPct)) : BigInt(bill.discountAmt) > 0n ? paiseToRupees(bill.discountAmt) : "");
  const [extras, setExtras] = useState<EditExtra[]>((bill.extraCharges ?? []).map((x) => ({ label: x.label, amount: paiseToRupees(x.amount), gstRate: x.gstRate != null ? String(x.gstRate) : "" })));
  const [roundOff, setRoundOff] = useState(BigInt(bill.roundOff) !== 0n || BigInt(bill.total) % 100n === 0n);
  const [merge, setMerge] = useState(bill.mergeItems);
  const [poNo, setPoNo] = useState(bill.poNo ?? "");
  const [vehicle, setVehicle] = useState(bill.vehicleNo ?? "");
  const [eway, setEway] = useState(bill.ewayBillNo ?? "");
  const [reverse, setReverse] = useState(bill.reverseCharge);
  const [ship, setShip] = useState<ShipToForm>(shipToForm(bill.shipToSnapshot));
  const shipProblem = gst ? shipToProblem(shipToPayload(ship)) : null;
  const [notes, setNotes] = useState(bill.notes ?? "");
  const [terms, setTerms] = useState(bill.terms ?? "");

  const pricing = pricingBody({ lines, mode, discount, extras, roundOff, placeOfSupply: place, gst });
  const valid = lines.some(isValidLine);
  const debounced = useDebounced(JSON.stringify({ customerId: bill.customerId, type: bill.type, ...pricing }), 400);
  const preview = useQuery({
    queryKey: ["bill-preview", debounced], enabled: valid, placeholderData: keepPreviousData,
    queryFn: () => api.post<BillPreviewResult>("/api/v1/bills/preview", JSON.parse(debounced)),
  });
  const p = preview.data;
  const setLine = (i: number, patch: Partial<EditLine>) => setLines((ls) => ls.map((l, j) => (j === i ? { ...l, ...patch } : l)));

  const fields = {
    date, dueDate, mergeItems: merge, notes: notes.trim() || null, terms: terms.trim() || null,
    ...(gst ? { poNo: poNo.trim() || null, vehicleNo: vehicle.trim() || null, ewayBillNo: eway.trim() || null, reverseCharge: reverse, shipTo: shipToPayload(ship) } : {}),
    ...pricing,
  };
  const save = useBillingMutation(() => api.patch(`/api/v1/bills/${bill.id}`, { number: number.trim() || undefined, ...fields }));
  const [previewing, setPreviewing] = useState(false);

  return (
    <>
      <main className="space-y-6 px-4 pb-72 pt-1">
        {gst && p && (
          <div className="rounded-xl bg-brand-soft px-4 py-3 text-sm text-brand"><b>{p.rule}</b>{p.taxMode !== "NONE" && p.placeOfSupply ? ` · place of supply ${STATE_CODES[p.placeOfSupply] ?? p.placeOfSupply}` : ""}</div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <Field label="Bill number"><Input value={number} onChange={(e) => setNumber(e.target.value)} /></Field>
          <Field label="Date"><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
          <Field label="Due date"><Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} /></Field>
          {gst && (
            <Field label="Place of supply">
              <Select value={place} onChange={(e) => setPlace(e.target.value)}>
                <option value="">Customer&apos;s state</option>
                {Object.entries(STATE_CODES).map(([c, n]) => <option key={c} value={c}>{n}</option>)}
              </Select>
            </Field>
          )}
        </div>

        <div>
          <Label>Items</Label>
          <div className="space-y-3">
            {lines.map((l, i) => (
              <div key={i} className="space-y-2 rounded-card border border-border p-3">
                <div className="flex gap-2">
                  <Input placeholder="Item or service" value={l.description} onChange={(e) => setLine(i, { description: e.target.value })} />
                  {lines.length > 1 && <button aria-label="Remove item" onClick={() => setLines(lines.filter((_, j) => j !== i))} className="grid size-12 shrink-0 place-items-center text-muted"><Trash2 size={18} /></button>}
                </div>
                <div className="grid grid-cols-4 gap-2">
                  <label className="block"><span className="mb-1 block text-[11px] font-medium leading-tight text-muted">Qty</span><Input placeholder="1" inputMode="decimal" value={l.qty} onChange={(e) => /^\d*(\.\d{0,3})?$/.test(e.target.value) && setLine(i, { qty: e.target.value })} /></label>
                  <label className="block"><span className="mb-1 block text-[11px] font-medium leading-tight text-muted">Unit</span><Input placeholder="pcs (Optional)" className="px-3 placeholder:text-sm" value={l.unit} onChange={(e) => setLine(i, { unit: e.target.value })} /></label>
                  <label className="col-span-2 block"><span className="mb-1 block text-[11px] font-medium leading-tight text-muted">Rate ₹</span><Input placeholder="0" inputMode="decimal" value={l.rate} onChange={money((v) => setLine(i, { rate: v }))} /></label>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <Input placeholder="Discount %" inputMode="decimal" value={l.discountPct} onChange={(e) => /^\d{0,3}(\.\d{0,2})?$/.test(e.target.value) && Number(e.target.value || 0) <= 100 && setLine(i, { discountPct: e.target.value })} />
                  {gst && <Input placeholder="HSN code" inputMode="numeric" value={l.hsn} onChange={(e) => setLine(i, { hsn: e.target.value })} />}
                </div>
                {gst && <div className="flex flex-wrap items-center gap-2"><span className="text-xs text-muted">GST %</span>{GST.map((r) => <Chip key={r} className="h-8 px-3" active={l.gstRate === r} onClick={() => setLine(i, { gstRate: l.gstRate === r ? "" : r })}>{r}</Chip>)}</div>}
              </div>
            ))}
            <Button variant="outline" full onClick={() => setLines([...lines, blankLine()])}><Plus size={18} />Add item</Button>
          </div>
        </div>

        <div>
          <Label>Discount on the whole bill</Label>
          <div className="mb-2 flex gap-2">
            <Chip active={mode === "none"} onClick={() => { setMode("none"); setDiscount(""); }}>None</Chip>
            <Chip active={mode === "pct"} onClick={() => setMode("pct")}>Percent %</Chip>
            <Chip active={mode === "amt"} onClick={() => setMode("amt")}>Amount ₹</Chip>
          </div>
          {mode !== "none" && <Input inputMode="decimal" placeholder={mode === "pct" ? "e.g. 5" : "e.g. 500"} value={discount} onChange={money(setDiscount)} />}
        </div>

        <div>
          <Label>Extra charges (transport, loading…)</Label>
          <div className="space-y-3">
            {extras.map((x, i) => (
              <div key={i} className="space-y-2 rounded-card border border-border p-3">
                <div className="flex gap-2">
                  <Input placeholder="Charge name" value={x.label} onChange={(e) => setExtras(extras.map((y, j) => (j === i ? { ...y, label: e.target.value } : y)))} />
                  <button aria-label="Remove charge" onClick={() => setExtras(extras.filter((_, j) => j !== i))} className="grid size-12 shrink-0 place-items-center text-muted"><Trash2 size={18} /></button>
                </div>
                <Input placeholder="Amount ₹" inputMode="decimal" value={x.amount} onChange={money((v) => setExtras(extras.map((y, j) => (j === i ? { ...y, amount: v } : y))))} />
                {gst && <div className="flex flex-wrap items-center gap-2"><span className="text-xs text-muted">GST %</span>{GST.map((r) => <Chip key={r} className="h-8 px-3" active={x.gstRate === r} onClick={() => setExtras(extras.map((y, j) => (j === i ? { ...y, gstRate: y.gstRate === r ? "" : r } : y)))}>{r}</Chip>)}</div>}
              </div>
            ))}
            <Button variant="outline" full onClick={() => setExtras([...extras, { label: "", amount: "", gstRate: "" }])}><Plus size={18} />Add charge</Button>
          </div>
        </div>

        {gst && (
          <div className="grid grid-cols-1 gap-3">
            <Field label="PO number"><Input value={poNo} onChange={(e) => setPoNo(e.target.value)} /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Vehicle no."><Input value={vehicle} onChange={(e) => setVehicle(e.target.value)} /></Field>
              <Field label="E-way bill no."><Input value={eway} onChange={(e) => setEway(e.target.value)} /></Field>
            </div>
          </div>
        )}
        {gst && (
          <div className="space-y-3">
            <label className="flex items-center justify-between rounded-card border border-border px-4 py-3">
              <span><span className="block font-medium">Reverse charge</span><span className="block text-xs text-muted">The buyer pays the GST instead of you</span></span>
              <input type="checkbox" checked={reverse} onChange={(e) => setReverse(e.target.checked)} className="size-5 accent-[var(--color-brand)]" />
            </label>
            <div className="space-y-3 rounded-card border border-border p-4">
              <label className="flex items-center justify-between">
                <span><span className="block font-medium">Deliver to the buyer&apos;s address</span><span className="block text-xs text-muted">Turn off to print a different ship-to</span></span>
                <input type="checkbox" checked={ship.same} onChange={(e) => setShip({ ...ship, same: e.target.checked })} className="size-5 accent-[var(--color-brand)]" />
              </label>
              {!ship.same && (
                <>
                  <Field label="Deliver to (name)"><Input value={ship.name} onChange={(e) => setShip({ ...ship, name: e.target.value })} /></Field>
                  <Field label="Delivery address"><textarea rows={2} value={ship.address} onChange={(e) => setShip({ ...ship, address: e.target.value })} className={area} /></Field>
                  <Field label="Delivery GSTIN (optional)" error={ship.gstin && !checkGstin(ship.gstin.toUpperCase()).valid && ship.gstin.length === 15 ? "Not a valid GSTIN" : undefined}>
                    <Input value={ship.gstin} maxLength={15} autoCapitalize="characters" onChange={(e) => setShip({ ...ship, gstin: e.target.value.toUpperCase() })} />
                  </Field>
                  <Field label="Delivery state">
                    <Select value={ship.stateCode} onChange={(e) => setShip({ ...ship, stateCode: e.target.value })}>
                      <option value="">Same as the GSTIN or buyer</option>
                      {Object.entries(STATE_CODES).map(([c, n]) => <option key={c} value={c}>{n}</option>)}
                    </Select>
                  </Field>
                  {shipProblem && <p role="alert" className="text-sm text-danger">{shipProblem}</p>}
                </>
              )}
            </div>
          </div>
        )}
        <Field label="Notes"><textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className={area} /></Field>
        <Field label="Terms for this bill"><textarea rows={3} value={terms} onChange={(e) => setTerms(e.target.value)} className={area} /></Field>

        <div className="divide-y divide-border rounded-card border border-border">
          <label className="flex items-center justify-between px-4 py-3"><span><span className="block font-medium">Round off</span><span className="block text-xs text-muted">Round the total to the nearest rupee</span></span><input type="checkbox" checked={roundOff} onChange={(e) => setRoundOff(e.target.checked)} className="size-5 accent-[var(--color-brand)]" /></label>
          {bill.challans.length > 0 && <label className="flex items-center justify-between px-4 py-3"><span><span className="block font-medium">Merge same items</span><span className="block text-xs text-muted">Challan lines of one item shown as one line</span></span><input type="checkbox" checked={merge} onChange={(e) => setMerge(e.target.checked)} className="size-5 accent-[var(--color-brand)]" /></label>}
        </div>
      </main>

      <div className="fixed inset-x-0 bottom-0 z-40 mx-auto max-w-md space-y-2 border-t border-border bg-bg/95 px-4 pb-[calc(env(safe-area-inset-bottom)+0.875rem)] pt-3 backdrop-blur">
        {p ? (
          <div className="space-y-0.5 text-sm" aria-live="polite">
            <div className="flex justify-between text-muted"><span>Taxable value</span><Amount paise={p.taxableValue} /></div>
            {p.taxMode === "CGST_SGST" && <div className="flex justify-between text-muted"><span>CGST + SGST</span><Amount paise={(BigInt(p.cgst) + BigInt(p.sgst)).toString()} /></div>}
            {p.taxMode === "IGST" && <div className="flex justify-between text-muted"><span>IGST</span><Amount paise={p.igst} /></div>}
            {BigInt(p.roundOff) !== 0n && <div className="flex justify-between text-muted"><span>Round off</span><Amount paise={p.roundOff} /></div>}
            <div className="flex justify-between text-lg font-bold"><span>Total</span><Amount paise={p.total} /></div>
            <p className="text-xs text-muted">{p.amountInWords}</p>
          </div>
        ) : <p className="text-center text-sm text-muted">{valid ? "Working out totals…" : "Add at least one item with a rate"}</p>}
        <Button full variant="outline" disabled={!valid || !p} onClick={() => setPreviewing(true)}>Preview bill</Button>
        <Button full size="lg" disabled={!valid || !p || save.isPending || !number.trim() || !!shipProblem}
          onClick={() => save.mutate(undefined as never, { onSuccess: () => { toast("Bill saved"); router.replace(`/billing/bills/${bill.id}`); }, onError: (e) => toast(e instanceof ApiError ? (e.fields ? Object.values(e.fields)[0]! : e.message) : "Could not save", { tone: "error" }) })}>
          Save changes
        </Button>
      </div>
      <Sheet open={previewing} onClose={() => setPreviewing(false)} title="Preview">
        {previewing && <PdfPreview url="/api/v1/bills/preview-pdf" body={{ customerId: bill.customerId, type: bill.type, number: number.trim() || undefined, templateKey: bill.templateKey, accentColor: bill.accentColor, ...fields }} debounceMs={0} />}
      </Sheet>
    </>
  );
}

/** Edit a bill: lines, discount, extra charges, GST details, dates. Totals update live; nothing is saved until you tap Save. */
export default function EditBillPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data: bill, isLoading } = useBill(id);
  return (
    <>
      <AppBar back title={bill ? `Edit ${bill.number}` : "Edit bill"} />
      {isLoading || !bill ? <ListSkeleton rows={4} /> : bill.status === "VOID" ? <p className="px-5 pt-6 text-muted">A deleted bill cannot be edited.</p> : <EditForm key={bill.id + bill.total} bill={bill} />}
    </>
  );
}
