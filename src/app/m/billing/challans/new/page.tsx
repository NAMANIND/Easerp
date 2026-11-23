"use client";
import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Check, Plus, Trash2 } from "lucide-react";
import { useBillingMutation, useCatalog, useCustomers, useLastRates } from "@/features/billing/hooks";
import { useAccounts } from "@/features/money/hooks";
import { api, ApiError } from "@/shared/api-client";
import { isoDate } from "@/shared/dates";
import { formatINR, toPaise } from "@/shared/money";
import { AppBar } from "@/ui/mobile/app-bar";
import { Avatar, ListSkeleton, Row, Section } from "@/ui/mobile/list";
import { toast } from "@/ui/mobile/toast";
import { Button } from "@/ui/primitives/button";
import { Chip } from "@/ui/primitives/chip";
import { Field, Input } from "@/ui/primitives/input";
import { PhotoField } from "@/features/uploads/photo-field";

interface Line { name: string; qty: string; rate: string; unit?: string }
const MODES = [["CASH", "Cash"], ["UPI", "UPI"], ["BANK", "Bank"], ["CHEQUE", "Cheque"]] as const;
const lineTotal = (l: Line) => (l.qty && l.rate ? Number(l.qty) * Number(l.rate) : 0);

function Flow() {
  const preset = useSearchParams().get("customerId");
  const [customerId, setCustomerId] = useState<string | null>(preset);
  const [q, setQ] = useState("");
  const { data: customers, isLoading } = useCustomers({ q, filter: "" });
  const customer = customers?.find((c) => c.id === customerId);
  const next = useQuery({ queryKey: ["next-number"], queryFn: () => api.get<{ bookNo: string; billNo: string }>("/api/v1/challans/next-number"), enabled: !!customerId });
  const [bookNo, setBookNo] = useState("");
  const [billNo, setBillNo] = useState("");
  const [date, setDate] = useState(isoDate());
  const [amountOnly, setAmountOnly] = useState(true);
  const [amount, setAmount] = useState("");
  const [lines, setLines] = useState<Line[]>([{ name: "", qty: "1", rate: "" }]);
  const [done, setDone] = useState<{ bookNo: string; billNo: string } | null>(null);
  const [paperOnly, setPaperOnly] = useState(false);
  const [photo, setPhoto] = useState<string | null>(null);
  const [received, setReceived] = useState(false);
  const [recAmount, setRecAmount] = useState("");
  const [recMode, setRecMode] = useState<(typeof MODES)[number][0]>("CASH");
  const [recAccount, setRecAccount] = useState("");
  const { data: catalog } = useCatalog();
  const { data: lastRates } = useLastRates(customerId);
  const { data: accounts } = useAccounts();
  const account = recAccount || (recMode === "CASH" ? accounts?.find((a) => a.kind === "CASH")?.id : accounts?.find((a) => a.kind === "BANK")?.id) || accounts?.[0]?.id || "";
  /** Tap an item: use the rate you charged this customer last time, else the item's usual rate. */
  const quickAdd = (c: { name: string; unit: string; defaultRate: string | null }) => {
    const last = lastRates?.find((r) => r.name.toLowerCase() === c.name.toLowerCase());
    const rate = last?.rate ?? c.defaultRate;
    setAmountOnly(false);
    setLines((ls) => [...ls.filter((l) => l.name || l.rate), { name: c.name, qty: "1", rate: rate ? String(Number(rate) / 100) : "", unit: last?.unit ?? c.unit }]);
  };
  const bk = bookNo || next.data?.bookNo || "";
  const bl = billNo || next.data?.billNo || "";
  const total = amountOnly ? Number(amount || 0) : lines.reduce((s, l) => s + lineTotal(l), 0);

  const m = useBillingMutation(() => api.post("/api/v1/challans", {
    customerId, bookNo: bk, billNo: bl, date,
    paperOnly,
    attachmentId: photo ?? undefined,
    ...(amountOnly ? { amountOnly: toPaise(amount).toString() } : { items: lines.filter((l) => l.name && l.rate).map((l) => ({ name: l.name, qty: l.qty || "1", unit: l.unit || "pcs", rate: toPaise(l.rate).toString() })) }),
    ...(received && Number(recAmount) > 0 ? { receivedNow: { amount: toPaise(recAmount).toString(), mode: recMode, accountId: account } } : {}),
  }));

  if (done) return (
    <>
      <AppBar title="Challan saved" />
      <main className="flex flex-col items-center gap-6 px-6 pt-10 text-center">
        <span className="grid size-20 place-items-center rounded-full bg-brand-soft text-brand"><Check size={40} strokeWidth={3} /></span>
        <div><h2 className="text-2xl font-bold">Challan {done.bookNo}/{done.billNo}</h2><p className="text-muted">{customer?.name}</p></div>
        <div className="w-full space-y-3">
          <Button full size="lg" onClick={() => { setDone(null); setBillNo(""); setBookNo(""); setAmount(""); setPhoto(null); setLines([{ name: "", qty: "1", rate: "" }]); next.refetch(); }}>Add another for {customer?.name.split(" ")[0]}</Button>
          <Link href={`/billing/bills/new?customerId=${customerId}`} className="block rounded-xl border border-brand/30 bg-brand-soft py-3.5 font-semibold text-brand">Make the bill</Link>
          <Link href="/billing" className="block py-3 font-semibold text-muted">Done</Link>
        </div>
      </main>
    </>
  );

  if (!customerId) return (
    <>
      <AppBar back title="Choose customer" />
      <main className="space-y-4">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search customers" className="mx-4 h-11 w-[calc(100%-2rem)] rounded-xl bg-surface px-4 outline-none focus:ring-2 focus:ring-brand/30" />
        {isLoading ? <ListSkeleton /> : (
          <Section>{customers?.map((c) => <Row key={c.id} leading={<Avatar name={c.name} />} title={c.name} onClick={() => setCustomerId(c.id)} />)}</Section>
        )}
        <Link href="/billing/customers/new" className="block px-5 text-sm font-semibold text-brand">+ New customer</Link>
      </main>
    </>
  );

  return (
    <>
      <AppBar back title={customer?.name ?? "New challan"} />
      <main className="space-y-5 px-4 pb-40 pt-2">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Book no."><Input value={bk} onChange={(e) => setBookNo(e.target.value)} inputMode="numeric" /></Field>
          <Field label="Bill no."><Input value={bl} onChange={(e) => setBillNo(e.target.value)} inputMode="numeric" /></Field>
        </div>
        <Field label="Date"><Input type="date" value={date} max={isoDate()} onChange={(e) => setDate(e.target.value)} /></Field>
        {catalog && catalog.length > 0 && (
          <div><p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">Quick add (last rate for this customer)</p>
            <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">{catalog.map((c) => <Chip key={c.id} onClick={() => quickAdd(c)}>{c.name}</Chip>)}</div></div>
        )}
        <div className="flex items-center justify-between">
          <p className="text-sm font-medium text-muted">{amountOnly ? "Amount" : "Items"}</p>
          <button className="text-sm font-semibold text-brand" onClick={() => setAmountOnly(!amountOnly)}>{amountOnly ? "Add item lines" : "Amount only"}</button>
        </div>
        {amountOnly ? (
          <Field><Input value={amount} onChange={(e) => /^\d*(\.\d{0,2})?$/.test(e.target.value) && setAmount(e.target.value)} inputMode="decimal" placeholder="₹ 0" className="h-14 text-2xl font-semibold" /></Field>
        ) : (
          <div className="space-y-3">
            {lines.map((l, i) => (
              <div key={i} className="space-y-2 rounded-card border border-border p-3">
                <div className="flex gap-2"><Input placeholder="Item" value={l.name} onChange={(e) => setLines(lines.map((x, j) => j === i ? { ...x, name: e.target.value } : x))} />
                  {lines.length > 1 && <button aria-label="Remove line" onClick={() => setLines(lines.filter((_, j) => j !== i))} className="grid size-12 shrink-0 place-items-center text-muted"><Trash2 size={18} /></button>}</div>
                <div className="grid grid-cols-2 gap-2">
                  <Input placeholder="Qty" inputMode="decimal" value={l.qty} onChange={(e) => setLines(lines.map((x, j) => j === i ? { ...x, qty: e.target.value } : x))} />
                  <Input placeholder="Rate ₹" inputMode="decimal" value={l.rate} onChange={(e) => setLines(lines.map((x, j) => j === i ? { ...x, rate: e.target.value } : x))} />
                </div>
              </div>
            ))}
            <Button variant="outline" full onClick={() => setLines([...lines, { name: "", qty: "1", rate: "" }])}><Plus size={18} />Add item</Button>
          </div>
        )}

        <PhotoField purpose="challan" label="Photo of the paper bill (optional)" hint="Take a picture of the paper challan, or choose one from your gallery." value={photo} onChange={setPhoto} />
        <div className="divide-y divide-border rounded-card border border-border">
          <label className="flex items-center justify-between px-4 py-3"><span><span className="block font-medium">Paper only</span><span className="block text-xs text-muted">No formal bill will be made for this challan</span></span><input type="checkbox" checked={paperOnly} onChange={(e) => setPaperOnly(e.target.checked)} className="size-5 accent-[var(--color-brand)]" /></label>
          <label className="flex items-center justify-between px-4 py-3"><span><span className="block font-medium">Money received now</span><span className="block text-xs text-muted">Record a payment along with this challan</span></span><input type="checkbox" checked={received} onChange={(e) => setReceived(e.target.checked)} className="size-5 accent-[var(--color-brand)]" /></label>
        </div>
        {received && (
          <div className="space-y-3 rounded-card border border-brand/30 bg-brand-soft/40 p-3">
            <Field label="Amount received (₹)"><Input value={recAmount} onChange={(e) => /^\d*(\.\d{0,2})?$/.test(e.target.value) && setRecAmount(e.target.value)} inputMode="decimal" placeholder="0" /></Field>
            <div className="flex flex-wrap gap-2">{MODES.map(([v, l]) => <Chip key={v} active={recMode === v} onClick={() => { setRecMode(v); setRecAccount(""); }}>{l}</Chip>)}</div>
            <div className="flex flex-wrap gap-2">{accounts?.map((a) => <Chip key={a.id} active={account === a.id} onClick={() => setRecAccount(a.id)}>{a.name}</Chip>)}</div>
            <p className="text-xs text-muted">It becomes a fund in Finances and clears this challan first.</p>
          </div>
        )}
      </main>
      <div className="fixed inset-x-0 bottom-0 z-40 mx-auto max-w-md space-y-2 border-t border-border bg-bg/95 px-4 pb-[calc(env(safe-area-inset-bottom)+0.875rem)] pt-3 backdrop-blur">
        <p className="text-center text-sm text-muted">Total <span className="font-semibold text-ink">{formatINR(BigInt(Math.round(total * 100)))}</span></p>
        <Button full size="lg" disabled={!bk || !bl || total <= 0 || m.isPending || (received && (!(Number(recAmount) > 0) || !account))}
          onClick={() => m.mutate(undefined as never, { onSuccess: () => setDone({ bookNo: bk, billNo: bl }), onError: (e) => toast(e instanceof ApiError ? e.message : "Failed", { tone: "error" }) })}>
          Save challan
        </Button>
      </div>
    </>
  );
}

export default function NewChallan() { return <Suspense><Flow /></Suspense>; }
