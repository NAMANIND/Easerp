"use client";
import { Can } from "@/ui/can";
import { openShare } from "@/features/share/store";
import { use, useState } from "react";
import Link from "next/link";
import { FilePlus2, FileText, HandCoins, Pencil, Printer, Share2 } from "lucide-react";
import { useBillsList, useChallans, useCustomerDetail, useBillingMutation, usePayments, useStatement } from "@/features/billing/hooks";
import { CustomerSheet } from "@/features/billing/mobile/customer-sheet";
import { PaymentSheet } from "@/features/billing/mobile/payment-sheet";
import type { PaymentRow, Statement } from "@/features/billing/types";
import { BillBadge } from "@/features/billing/mobile/bill-badge";
import { api, ApiError } from "@/shared/api-client";
import { shortDate, dateTime } from "@/shared/dates";
import { formatINR } from "@/shared/money";
import { usePrintStatement } from "@/ui/desktop/print-statement";
import { AppBar } from "@/ui/mobile/app-bar";
import { Avatar, Badge, EmptyState, ListSkeleton, Row, Section } from "@/ui/mobile/list";
import { Amount } from "@/ui/mobile/money";
import { Segmented } from "@/ui/mobile/segmented";
import { toast } from "@/ui/mobile/toast";
import { Button } from "@/ui/primitives/button";
import { Field, Input } from "@/ui/primitives/input";
import { Sheet } from "@/ui/primitives/sheet";

type Tab = "overview" | "bills" | "payments" | "statement";

/** Plain-text statement for WhatsApp and friends. */
function statementText(s: Statement) {
  const lines = [...s.entries].map((e) => `${dateTime(e.date, e.createdAt)}  ${e.label}  ${BigInt(e.credit) > 0n ? "-" + formatINR(e.credit) : formatINR(e.debit)}  (bal ${formatINR(e.balance)})`);
  return `Statement for ${s.customer.name}\n${lines.join("\n")}\n\nBalance due: ${formatINR(s.balance)}`;
}
function shareText(title: string, text: string, phone?: string | null) {
  openShare({ title, text, phone });
}

export default function CustomerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data: s, isLoading } = useStatement(id);
  const printStatement = usePrintStatement();
  const { data: detail } = useCustomerDetail(id);
  const [tab, setTab] = useState<Tab>("overview");
  const [pay, setPay] = useState(false);
  const [editing, setEditing] = useState(false);
  const aging: [string, string][] = s ? [["Not due", s.aging.notDue], ["1–15 days", s.aging.d1to15], ["16–30 days", s.aging.d16to30], ["30+ days", s.aging.d30plus]] : [];
  return (
    <>
      <AppBar back title={s?.customer.name ?? "Customer"} action={detail && <Can p="billing:challan"><button aria-label="Edit customer" onClick={() => setEditing(true)} className="grid size-11 place-items-center rounded-full text-brand active:bg-surface"><Pencil size={20} /></button></Can>} />
      {isLoading || !s ? <ListSkeleton rows={3} /> : (
        <main className="space-y-5 pb-8">
          <div className="flex flex-col items-center gap-1 px-4 pt-2 text-center">
            <Avatar name={s.customer.name} />
            <p className="mt-1 text-sm text-muted">{BigInt(s.credit) > 0n ? "Advance credit" : "To receive"}</p>
            <Amount paise={BigInt(s.credit) > 0n ? s.credit : s.balance} tone={BigInt(s.credit) > 0n ? "in" : "none"} className="text-4xl font-bold tracking-tight" />
            {BigInt(s.overdueTotal) > 0n && <p className="text-sm text-danger"><Amount paise={s.overdueTotal} /> overdue</p>}
          </div>
          <div className="grid grid-cols-3 gap-2 px-4">
            <Can p="billing:payment"><Button onClick={() => setPay(true)} className="h-16 flex-col gap-1 text-sm"><HandCoins size={22} />Payment</Button></Can>
            <Can p="billing:challan"><Link href={`/billing/challans/new?customerId=${id}`} className="flex h-16 flex-col items-center justify-center gap-1 rounded-xl bg-brand-soft text-sm font-semibold text-brand active:scale-[0.98]"><FilePlus2 size={22} />Challan</Link></Can>
            <Can p="billing:bill"><Link href={`/billing/bills/new?customerId=${id}`} className="flex h-16 flex-col items-center justify-center gap-1 rounded-xl bg-brand-soft text-sm font-semibold text-brand active:scale-[0.98]"><FileText size={22} />Bill</Link></Can>
          </div>
          <Segmented value={tab} onChange={setTab} options={[{ value: "overview", label: "Overview" }, { value: "bills", label: "Bills" }, { value: "payments", label: "Payments" }, { value: "statement", label: "Statement" }]} />

          {tab === "overview" && (
            <>
              <Section title="Ageing">{aging.map(([l, v]) => <Row key={l} chevron={false} title={l} trailing={<Amount paise={v} className="font-semibold" />} />)}</Section>
              <Section title="Not billed yet"><Row chevron={false} title={`${s.unbilledCount} open challan${s.unbilledCount === 1 ? "" : "s"}`} trailing={<Amount paise={s.unbilledTotal} className="font-semibold" />} /></Section>
              {detail && (
                <Section title="Details">
                  <Row chevron={false} title="Phone" trailing={detail.phone ?? "—"} />
                  <Row chevron={false} title="GSTIN" trailing={detail.gstin ?? "—"} />
                  <Row chevron={false} title="Credit days" trailing={detail.creditDays ?? "Default"} />
                  {detail.address && <Row chevron={false} title="Address" trailing={<span className="max-w-48 truncate">{detail.address}</span>} />}
                </Section>
              )}
            </>
          )}
          {tab === "bills" && <BillsTab customerId={id} />}
          {tab === "payments" && <PaymentsTab customerId={id} />}
          {tab === "statement" && (
            <>
              <div className="grid grid-cols-2 gap-2 px-4"><Button variant="soft" onClick={() => printStatement(s)}><Printer size={18} />Print</Button><Button variant="soft" onClick={() => shareText(`Statement ${s.customer.name}`, statementText(s), s.customer.phone)}><Share2 size={18} />Share</Button></div>
              <Section>
                {[...s.entries].reverse().map((e, i) => (
                  <Row key={i} chevron={false} title={e.label} subtitle={dateTime(e.date, e.createdAt)}
                    trailing={<div><Amount paise={BigInt(e.credit) > 0n ? e.credit : e.debit} tone={BigInt(e.credit) > 0n ? "in" : "none"} className="font-semibold" /><p className="text-xs text-muted">bal <Amount paise={e.balance} /></p></div>} />
                ))}
              </Section>
            </>
          )}
        </main>
      )}
      {s && <PaymentSheet key={String(pay)} customerId={id} name={s.customer.name} due={s.balance} open={pay} onClose={() => setPay(false)} />}
      {detail && editing && <CustomerSheet key={detail.id + detail.name + (detail.gstin ?? "")} customer={detail} open onClose={() => setEditing(false)} />}
    </>
  );
}

function BillsTab({ customerId }: { customerId: string }) {
  const { data: bills, isLoading } = useBillsList({ customerId });
  const { data: challans } = useChallans(customerId);
  if (isLoading) return <ListSkeleton rows={3} />;
  const tone = { OPEN: "warning", BILLED: "success", PAPER_ONLY: "muted", VOID: "danger" } as const;
  const label = { OPEN: "Open", BILLED: "Billed", PAPER_ONLY: "Paper only", VOID: "Deleted" } as const;
  return (
    <>
      <Section title="Bills">
        {!bills?.length ? <Row chevron={false} title="No bills yet" /> : bills.map((b) => (
          <Row key={b.id} href={`/billing/bills/${b.id}`} title={b.number} subtitle={<span className="flex items-center gap-2">{dateTime(b.date, b.createdAt)} <BillBadge bill={b} /></span>} trailing={<Amount paise={b.total} className="font-semibold" />} />
        ))}
      </Section>
      <Section title="Challans">
        {!challans?.length ? <Row chevron={false} title="No challans yet" /> : challans.map((c) => (
          <Row key={c.id} chevron={false} title={`Challan ${c.bookNo}/${c.billNo}`} subtitle={<span className="flex items-center gap-2">{dateTime(c.date, c.createdAt)} <Badge tone={tone[c.status]}>{label[c.status]}</Badge></span>} trailing={<Amount paise={c.total} className="font-semibold" />} />
        ))}
      </Section>
    </>
  );
}

function PaymentsTab({ customerId }: { customerId: string }) {
  const { data, isLoading } = usePayments(customerId);
  const [voiding, setVoiding] = useState<PaymentRow | null>(null);
  const [reason, setReason] = useState("");
  const m = useBillingMutation(() => api.post(`/api/v1/payments/${voiding!.id}/void`, { reason }));
  if (isLoading) return <ListSkeleton rows={3} />;
  if (!data?.length) return <EmptyState title="No payments yet" hint="Record a payment with the button above." />;
  return (
    <>
      <Section>
        {data.map((p) => (
          <div key={p.id} className="flex min-h-[64px] items-center gap-3 px-4 py-3">
            <div className="min-w-0 flex-1">
              <p className={`font-medium ${p.voidedAt ? "line-through text-muted" : ""}`}>{dateTime(p.date, p.createdAt)} · {p.mode.toLowerCase()}{p.reference ? ` ${p.reference}` : ""}</p>
              <p className="text-xs text-muted">
                {p.voidedAt ? `Deleted: ${p.voidReason ?? ""}` : p.fundId ? <Link href={`/money/funds/${p.fundId}`} className="font-semibold text-brand">Open its fund</Link> : "Payment"}
              </p>
            </div>
            <Amount paise={p.amount} tone="in" className={`font-semibold ${p.voidedAt ? "opacity-40" : ""}`} />
            <Can p="billing:void">{!p.voidedAt && <button onClick={() => setVoiding(p)} className="rounded-lg px-2 py-1 text-xs font-semibold text-danger active:bg-surface">Delete</button>}</Can>
          </div>
        ))}
      </Section>
      <Sheet open={!!voiding} onClose={() => { setVoiding(null); setReason(""); }} title="Delete this payment">
        <div className="space-y-4">
          <p className="text-sm text-muted">The fund it created is removed too. The record stays, crossed out.</p>
          <Field label="Reason"><Input value={reason} onChange={(e) => setReason(e.target.value)} autoFocus /></Field>
          <Button full variant="danger" size="lg" disabled={reason.trim().length < 3 || m.isPending}
            onClick={() => m.mutate(undefined as never, { onSuccess: () => { toast("Payment deleted"); setVoiding(null); setReason(""); }, onError: (e) => toast(e instanceof ApiError ? e.message : "Failed", { tone: "error" }) })}>
            Delete payment
          </Button>
        </div>
      </Sheet>
    </>
  );
}
