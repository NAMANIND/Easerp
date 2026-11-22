"use client";
import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Check, FilePlus2, Layers, Plus, Trash2 } from "lucide-react";
import { useBillingMutation, useCatalog, useChallans, useCustomers } from "@/features/billing/hooks";
import { useSettings } from "@/features/settings/hooks";
import { api, ApiError } from "@/shared/api-client";
import { addDays, isoDate, shortDate } from "@/shared/dates";
import { formatINR, toPaise } from "@/shared/money";
import { AppBar } from "@/ui/mobile/app-bar";
import { Avatar, EmptyState, ListSkeleton, Row, Section } from "@/ui/mobile/list";
import { Amount } from "@/ui/mobile/money";
import { Segmented } from "@/ui/mobile/segmented";
import { toast } from "@/ui/mobile/toast";
import { Button } from "@/ui/primitives/button";
import { Chip } from "@/ui/primitives/chip";
import { Input } from "@/ui/primitives/input";
import { cn } from "@/ui/cn";

/** Shown when GST is chosen but the company GSTIN has not been set yet. It is set once in Settings, never while billing. */
function GstinNotice() {
  return (
    <div className="mx-4 rounded-xl bg-amber-50 px-4 py-3 text-sm text-warning">
      Set your company&apos;s GSTIN once in <Link href="/settings/business" className="font-semibold underline">Settings</Link> to make GST invoices. Until then, make a simple bill.
    </div>
  );
}

/** Make a bill from a customer's open challans. */
function ChallanFlow({ presetCustomer }: { presetCustomer: string | null }) {
  const [customerId, setCustomerId] = useState<string | null>(presetCustomer);
  const { data: customers, isLoading: loadingC } = useCustomers({ q: "", filter: "unbilled" });
  const { data: challans, isLoading } = useChallans(customerId, "OPEN");
  const [skip, setSkip] = useState<Set<string>>(new Set());
  const { data: settings } = useSettings();
  const [chosenType, setType] = useState<"GST_INVOICE" | "SIMPLE" | null>(null);
  const hasGstin = !!settings?.gstin;
  const type = chosenType ?? (settings && !hasGstin ? "SIMPLE" : "GST_INVOICE");
  const needsGstin = type === "GST_INVOICE" && !!settings && !hasGstin;
  const [made, setMade] = useState<{ id: string; number: string; total: string } | null>(null);
  const [period, setPeriod] = useState<"all" | "week" | "month">("all");
  const today = isoDate();
  const weekStart = addDays(today, -((new Date().getDay() + 6) % 7)); // Monday
  const monthStart = today.slice(0, 8) + "01";
  const visible = (challans ?? []).filter((c) => period === "all" || c.date.slice(0, 10) >= (period === "week" ? weekStart : monthStart));
  const picked = visible.filter((c) => !skip.has(c.id));
  const allOn = visible.length > 0 && picked.length === visible.length;
  const toggleAll = () => setSkip((s) => { const n = new Set(s); for (const c of visible) allOn ? n.add(c.id) : n.delete(c.id); return n; });
  const total = picked.reduce((s, c) => s + BigInt(c.total), 0n);
  const m = useBillingMutation(() => api.post<{ id: string; number: string; total: string }>("/api/v1/bills", { customerId, type, challanIds: picked.map((c) => c.id) }));
  const customer = customers?.find((c) => c.id === customerId);

  if (made) return (
    <>
      <AppBar title="Bill created" />
      <main className="flex flex-col items-center gap-6 px-6 pt-10 text-center">
        <span className="grid size-20 place-items-center rounded-full bg-brand-soft text-brand"><Check size={40} strokeWidth={3} /></span>
        <div><h2 className="text-2xl font-bold">{made.number}</h2><Amount paise={made.total} className="text-3xl font-bold" /></div>
        <div className="w-full space-y-3">
          <Link href={`/billing/bills/${made.id}`} className="block rounded-xl bg-brand py-3.5 font-semibold text-brand-ink">View bill</Link>
          <Link href={`/billing/customers/${customerId}`} className="block py-3 font-semibold text-brand">Record a payment</Link>
        </div>
      </main>
    </>
  );

  if (!customerId) return (
    <>
      <AppBar back title="Make a bill" />
      <main className="space-y-4">
        <p className="px-5 text-sm text-muted">Customers with challans that are not billed yet</p>
        {loadingC ? <ListSkeleton /> : !customers?.length ? <EmptyState title="Nothing to bill" hint="Add challans first." /> : (
          <Section>{customers.map((c) => <Row key={c.id} leading={<Avatar name={c.name} />} title={c.name} subtitle={`${c.unbilledCount} challan${c.unbilledCount === 1 ? "" : "s"}`} trailing={<Amount paise={c.unbilledTotal} className="font-semibold" />} onClick={() => setCustomerId(c.id)} />)}</Section>
        )}
      </main>
    </>
  );

  return (
    <>
      <AppBar back title={customer?.name ?? "Make a bill"} />
      <main className="space-y-5 pb-44">
        <Segmented value={type} onChange={setType} options={[{ value: "GST_INVOICE", label: "GST invoice" }, { value: "SIMPLE", label: "Simple bill" }]} />
        {needsGstin && <GstinNotice />}
        {isLoading ? <ListSkeleton rows={3} /> : !challans?.length ? <EmptyState title="No open challans" hint="Every challan for this customer is already billed." /> : (
          <>
          <div className="no-scrollbar flex gap-2 overflow-x-auto px-4">
            {([["all", "All open"], ["week", "This week"], ["month", "This month"]] as const).map(([v, l]) => <Chip key={v} active={period === v} onClick={() => setPeriod(v)}>{l}</Chip>)}
          </div>
          <Section title="Pick challans" action={visible.length > 0 ? <button onClick={toggleAll} className="text-xs font-semibold text-brand">{allOn ? "Clear all" : "Select all"}</button> : undefined}>
            {visible.length === 0 && <Row chevron={false} title="No challans in this period" />}
            {visible.map((c) => {
              const on = !skip.has(c.id);
              return (
                <Row key={c.id} chevron={false} onClick={() => setSkip((s) => { const n = new Set(s); on ? n.add(c.id) : n.delete(c.id); return n; })}
                  leading={<span className={cn("grid size-7 place-items-center rounded-full border-2", on ? "border-brand bg-brand text-brand-ink" : "border-border")}>{on && <Check size={16} strokeWidth={3} />}</span>}
                  title={`Challan ${c.bookNo}/${c.billNo}`} subtitle={shortDate(c.date)} trailing={<Amount paise={c.total} className="font-semibold" />} />
              );
            })}
          </Section>
          </>
        )}
      </main>
      <div className="pb-safe fixed inset-x-0 bottom-0 z-40 mx-auto max-w-md space-y-2 border-t border-border bg-bg/95 p-4 backdrop-blur">
        <p className="text-center text-sm text-muted">{picked.length} selected · <Amount paise={total} className="font-semibold text-ink" /> before tax</p>
        <Button full size="lg" disabled={!picked.length || needsGstin || m.isPending}
          onClick={() => m.mutate(undefined as never, { onSuccess: (b) => setMade(b as never), onError: (e) => toast(e instanceof ApiError ? e.message : "Failed", { tone: "error" }) })}>
          Create bill
        </Button>
      </div>
    </>
  );
}

interface Line { description: string; qty: string; rate: string; gstRate: string; hsn: string; unit: string }
const blank = (): Line => ({ description: "", qty: "1", rate: "", gstRate: "", hsn: "", unit: "nos" });
const GST_RATES = ["0", "5", "12", "18", "28"];

/** A bill with no challan behind it: pick the customer, type or pick the items. */
function ManualFlow({ presetCustomer }: { presetCustomer: string | null }) {
  const [customerId, setCustomerId] = useState<string | null>(presetCustomer);
  const [q, setQ] = useState("");
  const { data: customers, isLoading } = useCustomers({ q, filter: "" });
  const { data: catalog } = useCatalog();
  const { data: settings } = useSettings();
  const [chosenType, setType] = useState<"GST_INVOICE" | "SIMPLE" | null>(null);
  const hasGstin = !!settings?.gstin;
  const type = chosenType ?? (settings && !hasGstin ? "SIMPLE" : "GST_INVOICE");
  const needsGstin = type === "GST_INVOICE" && !!settings && !hasGstin;
  const [lines, setLines] = useState<Line[]>([blank()]);
  const [made, setMade] = useState<{ id: string; number: string; total: string } | null>(null);
  const customer = customers?.find((c) => c.id === customerId);
  const gst = type === "GST_INVOICE";
  const valid = lines.filter((l) => l.description.trim() && Number(l.rate) > 0 && Number(l.qty) > 0);
  const subtotal = valid.reduce((s, l) => s + Number(l.qty) * Number(l.rate), 0);
  const set = (i: number, patch: Partial<Line>) => setLines((ls) => ls.map((l, j) => (j === i ? { ...l, ...patch } : l)));
  const m = useBillingMutation(() => api.post<{ id: string; number: string; total: string }>("/api/v1/bills", {
    customerId, type,
    items: valid.map((l) => ({ description: l.description.trim(), qty: l.qty, unit: l.unit, rate: toPaise(l.rate).toString(), ...(gst && l.hsn ? { hsn: l.hsn } : {}), ...(gst && l.gstRate !== "" ? { gstRate: Number(l.gstRate) } : {}) })),
  }));

  if (made) return (
    <>
      <AppBar title="Bill created" />
      <main className="flex flex-col items-center gap-6 px-6 pt-10 text-center">
        <span className="grid size-20 place-items-center rounded-full bg-brand-soft text-brand"><Check size={40} strokeWidth={3} /></span>
        <div><h2 className="text-2xl font-bold">{made.number}</h2><Amount paise={made.total} className="text-3xl font-bold" /></div>
        <div className="w-full space-y-3">
          <Link href={`/billing/bills/${made.id}`} className="block rounded-xl bg-brand py-3.5 font-semibold text-brand-ink">View bill</Link>
          <Link href={`/billing/customers/${customerId}`} className="block py-3 font-semibold text-brand">Record a payment</Link>
        </div>
      </main>
    </>
  );

  if (!customerId) return (
    <>
      <AppBar back title="New bill: customer" />
      <main className="space-y-4">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search customers" className="mx-4 h-11 w-[calc(100%-2rem)] rounded-xl bg-surface px-4 outline-none focus:ring-2 focus:ring-brand/30" />
        {isLoading ? <ListSkeleton /> : <Section>{customers?.map((c) => <Row key={c.id} leading={<Avatar name={c.name} />} title={c.name} onClick={() => setCustomerId(c.id)} />)}</Section>}
        <Link href="/billing/customers/new" className="block px-5 text-sm font-semibold text-brand">+ New customer</Link>
      </main>
    </>
  );

  return (
    <>
      <AppBar back title={customer?.name ?? "New bill"} />
      <main className="space-y-5 px-4 pb-44 pt-1">
        <div className="-mx-4 space-y-3"><Segmented value={type} onChange={setType} options={[{ value: "GST_INVOICE", label: "GST invoice" }, { value: "SIMPLE", label: "Simple bill" }]} />{needsGstin && <GstinNotice />}</div>
        {catalog && catalog.length > 0 && (
          <div><p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">Quick add from your items</p>
            <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
              {catalog.map((c) => <Chip key={c.id} onClick={() => setLines((ls) => [...ls.filter((l) => l.description || l.rate), { description: c.name, qty: "1", rate: c.defaultRate ? String(Number(c.defaultRate) / 100) : "", gstRate: c.gstRate ?? "", hsn: c.hsn ?? "", unit: c.unit }])}>{c.name}</Chip>)}
            </div></div>
        )}
        <div className="space-y-3">
          {lines.map((l, i) => (
            <div key={i} className="space-y-2 rounded-card border border-border p-3">
              <div className="flex gap-2">
                <Input placeholder="Item or service" value={l.description} onChange={(e) => set(i, { description: e.target.value })} />
                {lines.length > 1 && <button aria-label="Remove line" onClick={() => setLines(lines.filter((_, j) => j !== i))} className="grid size-12 shrink-0 place-items-center text-muted"><Trash2 size={18} /></button>}
              </div>
              <div className="grid grid-cols-3 gap-2">
                <Input placeholder="Qty" inputMode="decimal" value={l.qty} onChange={(e) => set(i, { qty: e.target.value })} />
                <Input placeholder="Unit" value={l.unit} onChange={(e) => set(i, { unit: e.target.value })} />
                <Input placeholder="Rate ₹" inputMode="decimal" value={l.rate} onChange={(e) => /^\d*(\.\d{0,2})?$/.test(e.target.value) && set(i, { rate: e.target.value })} />
              </div>
              {gst && (
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2"><span className="text-xs text-muted">GST %</span>{GST_RATES.map((r) => <Chip key={r} className="h-8 px-3" active={l.gstRate === r} onClick={() => set(i, { gstRate: l.gstRate === r ? "" : r })}>{r}</Chip>)}</div>
                  <Input placeholder="HSN code (optional)" value={l.hsn} onChange={(e) => set(i, { hsn: e.target.value })} inputMode="numeric" />
                </div>
              )}
            </div>
          ))}
          <Button variant="outline" full onClick={() => setLines([...lines, blank()])}><Plus size={18} />Add item</Button>
        </div>
      </main>
      <div className="pb-safe fixed inset-x-0 bottom-0 z-40 mx-auto max-w-md space-y-2 border-t border-border bg-bg/95 p-4 backdrop-blur">
        <p className="text-center text-sm text-muted">{valid.length} item{valid.length === 1 ? "" : "s"} · {formatINR(BigInt(Math.round(subtotal * 100)))} before tax</p>
        <Button full size="lg" disabled={!valid.length || needsGstin || m.isPending}
          onClick={() => m.mutate(undefined as never, { onSuccess: (b) => setMade(b as never), onError: (e) => toast(e instanceof ApiError ? (e.fields ? Object.values(e.fields)[0]! : e.message) : "Failed", { tone: "error" }) })}>
          Create bill
        </Button>
      </div>
    </>
  );
}

/** Make bill: choose how to bill (from challans, or a new bill with no challan). */
function Flow() {
  const params = useSearchParams();
  const preset = params.get("customerId");
  const [mode, setMode] = useState<"challans" | "manual" | null>((params.get("mode") as "challans" | "manual" | null) ?? (preset ? "challans" : null));
  if (mode === "challans") return <ChallanFlow presetCustomer={preset} />;
  if (mode === "manual") return <ManualFlow presetCustomer={preset} />;
  return (
    <>
      <AppBar back title="Make bill" />
      <main className="space-y-3 px-4 pt-2">
        <p className="px-1 text-sm text-muted">How do you want to make this bill?</p>
        <button onClick={() => setMode("challans")} className="flex w-full items-center gap-4 rounded-card border border-border p-4 text-left transition active:bg-surface">
          <span className="grid size-14 place-items-center rounded-2xl bg-brand-soft text-brand"><Layers size={28} /></span>
          <span className="flex-1"><span className="block text-lg font-semibold">From challans</span><span className="block text-sm text-muted">Pick a customer&apos;s open paper bills and turn them into one bill</span></span>
        </button>
        <button onClick={() => setMode("manual")} className="flex w-full items-center gap-4 rounded-card border border-border p-4 text-left transition active:bg-surface">
          <span className="grid size-14 place-items-center rounded-2xl bg-brand-soft text-brand"><FilePlus2 size={28} /></span>
          <span className="flex-1"><span className="block text-lg font-semibold">New bill</span><span className="block text-sm text-muted">No challan needed. Type the items and amounts directly</span></span>
        </button>
      </main>
    </>
  );
}

export default function NewBill() { return <Suspense><Flow /></Suspense>; }
