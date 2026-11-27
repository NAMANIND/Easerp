"use client";
import Link from "next/link";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import { CustomerPicker, useCustomerInfo } from "@/features/billing/desktop/common";
import { useBillingMutation, useCatalog, useLastRates } from "@/features/billing/hooks";
import { useAccounts } from "@/features/money/hooks";
import { api, ApiError } from "@/shared/api-client";
import { isoDate } from "@/shared/dates";
import { toPaise } from "@/shared/money";
import { PhotoField, photosHidden } from "@/features/uploads/photo-field";
import { DField, DInput, DSelect, Toggle } from "@/ui/desktop/controls";
import { PageHeader, Panel } from "@/ui/desktop/page";
import { toast } from "@/ui/mobile/toast";
import { Button } from "@/ui/primitives/button";

interface Line { name: string; qty: string; unit: string; rate: string }
const blank = (): Line => ({ name: "", qty: "1", unit: "", rate: "" });
const cell = "h-9 w-full rounded-md border border-border bg-bg px-2 text-sm outline-none focus:border-brand focus:ring-1 focus:ring-brand/30";
const MODES = [["CASH", "Cash"], ["UPI", "UPI"], ["BANK", "Bank"], ["CHEQUE", "Cheque"]] as const;

function Form() {
  const preset = useSearchParams().get("customerId");
  const [customer, setCustomer] = useState<{ id: string; name: string } | null>(preset ? { id: preset, name: "" } : null);
  const info = useCustomerInfo(customer?.id ?? null);
  const shown = customer ? { id: customer.id, name: customer.name || info.data?.name || "" } : null;
  const { data: catalog } = useCatalog();
  const { data: lastRates } = useLastRates(customer?.id ?? null);
  const { data: accounts } = useAccounts();
  const next = useQuery({ queryKey: ["next-number-d"], enabled: !!customer, queryFn: () => api.get<{ bookNo: string; billNo: string }>("/api/v1/challans/next-number") });
  const [bookNo, setBookNo] = useState("");
  const [billNo, setBillNo] = useState("");
  const [date, setDate] = useState(isoDate());
  const [amountOnly, setAmountOnly] = useState(false);
  const [amount, setAmount] = useState("");
  const [lines, setLines] = useState<Line[]>([blank()]);
  const [paperOnly, setPaperOnly] = useState(false);
  const [photo, setPhoto] = useState<string | null>(null);
  const [received, setReceived] = useState(false);
  const [recAmount, setRecAmount] = useState("");
  const [recMode, setRecMode] = useState<(typeof MODES)[number][0]>("CASH");
  const [accountId, setAccountId] = useState("");
  const [saved, setSaved] = useState<string | null>(null);

  const bk = bookNo || next.data?.bookNo || "";
  const bl = billNo || next.data?.billNo || "";
  const account = accountId || (recMode === "CASH" ? accounts?.find((a) => a.kind === "CASH")?.id : accounts?.find((a) => a.kind === "BANK")?.id) || accounts?.[0]?.id || "";
  const total = amountOnly ? Number(amount || 0) : lines.reduce((s, l) => s + Number(l.qty || 0) * Number(l.rate || 0), 0);
  const setLine = (i: number, patch: Partial<Line>) => setLines((ls) => ls.map((l, j) => (j === i ? { ...l, ...patch } : l)));

  function describe(i: number, text: string) {
    const c = catalog?.find((x) => x.name.toLowerCase() === text.trim().toLowerCase());
    if (!c) return setLine(i, { name: text });
    const last = lastRates?.find((r) => r.name.toLowerCase() === c.name.toLowerCase());
    const rate = last?.rate ?? c.defaultRate;
    setLines((ls) => ls.map((l, j) => (j === i ? { ...l, name: text, unit: last?.unit ?? c.unit, rate: l.rate || (rate ? String(Number(rate) / 100) : "") } : l)));
  }

  const m = useBillingMutation(() => api.post("/api/v1/challans", {
    customerId: customer!.id, bookNo: bk, billNo: bl, date, paperOnly, attachmentId: photo ?? undefined,
    ...(amountOnly ? { amountOnly: toPaise(amount).toString() } : { items: lines.filter((l) => l.name && Number(l.rate) > 0).map((l) => ({ name: l.name, qty: l.qty || "1", unit: l.unit || "pcs", rate: toPaise(l.rate).toString() })) }),
    ...(received && Number(recAmount) > 0 ? { receivedNow: { amount: toPaise(recAmount).toString(), mode: recMode, accountId: account } } : {}),
  }));
  const valid = !!customer && !!bk && !!bl && total > 0 && (!received || Number(recAmount) > 0);
  const save = () => m.mutate(undefined as never, {
    onSuccess: () => { setSaved(`${bk}/${bl}`); toast(`Challan ${bk}/${bl} saved`); setBillNo(""); setPhoto(null); setAmount(""); setRecAmount(""); setReceived(false); setLines([blank()]); next.refetch(); },
    onError: (e) => toast(e instanceof ApiError ? e.message : "Could not save", { tone: "error" }),
  });

  return (
    <>
      <PageHeader title="Add challan" description="Record the paper bill exactly as written." actions={<Link href="/billing/challans" className="text-sm font-medium text-brand">All challans</Link>} />
      {saved && <p className="mb-4 flex items-center justify-between rounded-lg bg-brand-soft px-4 py-3 text-sm text-brand">Challan {saved} saved. The next number is filled in.<Link href={`/billing/bills/new?customerId=${customer?.id}`} className="font-semibold underline">Make the bill</Link></p>}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-5">
          <Panel title="Challan">
            <div className="grid gap-4 p-5 sm:grid-cols-4">
              <div className="sm:col-span-2"><CustomerPicker value={shown} onChange={(c) => { setCustomer(c); setSaved(null); }} autoFocus={!preset} /></div>
              <DField label="Book no."><DInput value={bk} onChange={(e) => setBookNo(e.target.value)} inputMode="numeric" /></DField>
              <DField label="Bill no."><DInput value={bl} onChange={(e) => setBillNo(e.target.value)} inputMode="numeric" /></DField>
              <DField label="Date"><DInput type="date" value={date} max={isoDate()} onChange={(e) => setDate(e.target.value)} /></DField>
            </div>
          </Panel>

          <Panel title={amountOnly ? "Amount" : "Items"} action={<div className="flex items-center gap-3 text-sm"><span className="text-muted">Amount only</span><Toggle checked={amountOnly} onChange={setAmountOnly} label="Amount only" /></div>}>
            {amountOnly ? (
              <div className="max-w-xs p-5"><DField label="Total amount (₹)"><DInput value={amount} inputMode="decimal" placeholder="0.00" onChange={(e) => /^\d*(\.\d{0,2})?$/.test(e.target.value) && setAmount(e.target.value)} autoFocus /></DField></div>
            ) : (
              <div className="p-3">
                <datalist id="ch-items">{catalog?.map((c) => <option key={c.id} value={c.name} />)}</datalist>
                <table className="w-full text-sm">
                  <thead className="text-left text-xs font-semibold uppercase tracking-wide text-muted"><tr><th className="px-1 pb-2">Item</th><th className="w-20 px-1 pb-2">Qty</th><th className="w-32 px-1 pb-2">Unit</th><th className="w-28 px-1 pb-2">Rate ₹</th><th className="w-28 px-1 pb-2 text-right">Amount</th><th className="w-8" /></tr></thead>
                  <tbody>
                    {lines.map((l, i) => (
                      <tr key={i}>
                        <td className="px-1 py-1"><input className={cell} list="ch-items" value={l.name} placeholder="Item" onChange={(e) => describe(i, e.target.value)} /></td>
                        <td className="px-1 py-1"><input className={cell} value={l.qty} inputMode="decimal" onChange={(e) => /^\d*(\.\d{0,3})?$/.test(e.target.value) && setLine(i, { qty: e.target.value })} /></td>
                        <td className="px-1 py-1"><input className={cell} placeholder="pcs (Optional)" value={l.unit} onChange={(e) => setLine(i, { unit: e.target.value })} /></td>
                        <td className="px-1 py-1"><input className={cell} value={l.rate} inputMode="decimal" onChange={(e) => /^\d*(\.\d{0,2})?$/.test(e.target.value) && setLine(i, { rate: e.target.value })}
                          onKeyDown={(e) => { if (e.key === "Enter" && i === lines.length - 1) { e.preventDefault(); setLines([...lines, blank()]); } }} /></td>
                        <td className="px-1 py-1 text-right tabular-nums">₹{(Number(l.qty || 0) * Number(l.rate || 0)).toLocaleString("en-IN", { minimumFractionDigits: 2 })}</td>
                        <td className="px-1 py-1">{lines.length > 1 && <button aria-label="Remove item" onClick={() => setLines(lines.filter((_, j) => j !== i))} className="grid size-8 place-items-center rounded-md text-muted hover:text-danger"><Trash2 size={15} /></button>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <Button size="sm" variant="outline" className="mt-2" onClick={() => setLines([...lines, blank()])}><Plus size={15} />Add item</Button>
              </div>
            )}
          </Panel>
        </div>

        <aside className="space-y-5 lg:sticky lg:top-20 lg:self-start">
          {!photosHidden("challan") && <Panel title="Photo of the paper bill">
            <div className="p-5"><PhotoField variant="desktop" purpose="challan" label="Attach a photo or PDF" hint="Optional. Opens full size from the challan later." value={photo} onChange={setPhoto} /></div>
          </Panel>}
          <Panel title="Options">
            <div className="space-y-4 p-5">
              <div className="flex items-center justify-between"><div><p className="text-sm font-medium">Paper only</p><p className="text-xs text-muted">No formal bill will be made</p></div><Toggle checked={paperOnly} onChange={setPaperOnly} label="Paper only" /></div>
              <div className="flex items-center justify-between"><div><p className="text-sm font-medium">Money received now</p><p className="text-xs text-muted">Becomes a fund in Expenses</p></div><Toggle checked={received} onChange={setReceived} label="Money received now" /></div>
              {received && (
                <div className="space-y-3 rounded-lg bg-surface p-3">
                  <DField label="Amount (₹)"><DInput value={recAmount} inputMode="decimal" onChange={(e) => /^\d*(\.\d{0,2})?$/.test(e.target.value) && setRecAmount(e.target.value)} /></DField>
                  <DField label="Mode"><DSelect value={recMode} onChange={(e) => { setRecMode(e.target.value as typeof recMode); setAccountId(""); }}>{MODES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</DSelect></DField>
                  <DField label="Into"><DSelect value={account} onChange={(e) => setAccountId(e.target.value)}>{accounts?.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</DSelect></DField>
                </div>
              )}
            </div>
          </Panel>
          <div className="rounded-xl border border-border bg-bg p-5">
            <p className="text-xs text-muted">Challan total</p>
            <p className="mb-4 text-3xl font-bold tabular-nums">₹{total.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</p>
            <Button className="w-full" disabled={!valid || m.isPending} onClick={save}>{m.isPending ? "Saving…" : "Save challan"}</Button>
          </div>
        </aside>
      </div>
    </>
  );
}

export default function NewChallanPage() { return <Suspense><Form /></Suspense>; }
