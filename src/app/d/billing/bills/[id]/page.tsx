"use client";
import { Can } from "@/ui/can";
import { CreatedBanner } from "@/features/billing/created-banner";
import Link from "next/link";
import { use, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { HandCoins, Pencil } from "lucide-react";
import { BillPaper, type PaperData } from "@/features/billing/desktop/bill-paper";
import { BillStatusPill, DesktopBillActions } from "@/features/billing/desktop/common";
import { PaymentDialog } from "@/features/billing/desktop/payment-dialog";
import { useBillingMutation } from "@/features/billing/hooks";
import type { BillFull } from "@/features/billing/types";
import { api, ApiError } from "@/shared/api-client";
import { shortDate } from "@/shared/dates";
import { ReasonModal } from "@/ui/admin/reason-modal";
import { PageHeader, Panel } from "@/ui/desktop/page";
import { Amount } from "@/ui/mobile/money";
import { toast } from "@/ui/mobile/toast";
import { Button } from "@/ui/primitives/button";

interface BillDetail extends BillFull {
  supplierSnapshot: { name: string; address?: string | null; gstin?: string | null };
  buyerSnapshot: { name: string; address?: string | null; gstin?: string | null };
  taxableValue: string; cgst: string; sgst: string; igst: string; amountInWords: string; voidReason: string | null;
  payment: { paid: string; outstanding: string; status: "paid" | "partial" | "unpaid"; daysOverdue: number } | null;
}
const TEMPLATES = [["classic", "Classic"], ["modern", "Modern"], ["compact", "Compact"]] as const;
const ACCENTS = ["#0f766e", "#1d4ed8", "#7c3aed", "#be123c", "#b45309", "#0f172a"];

export default function BillPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const qc = useQueryClient();
  const { data: b, isLoading } = useQuery({ queryKey: ["bill", id], queryFn: () => api.get<BillDetail>(`/api/v1/bills/${id}`) });
  const [paying, setPaying] = useState(false);
  const [voiding, setVoiding] = useState(false);
  const voidM = useBillingMutation((reason: string) => api.post(`/api/v1/bills/${id}/void`, { reason }));
  const style = useMutation({ mutationFn: (body: { templateKey?: string; accentColor?: string }) => api.patch(`/api/v1/bills/${id}`, body), onSuccess: () => qc.invalidateQueries({ queryKey: ["bill", id] }), onError: () => toast("Could not change the look", { tone: "error" }) });

  if (isLoading || !b) return <p className="py-24 text-center text-sm text-muted">Loading…</p>;
  const gst = b.type === "GST_INVOICE";
  const paper: PaperData = {
    type: b.type, number: b.number, date: b.date, dueDate: b.dueDate, templateKey: b.templateKey, accentColor: b.accentColor,
    supplier: b.supplierSnapshot, buyer: b.buyerSnapshot, shipTo: (b as unknown as { shipToSnapshot?: PaperData["shipTo"] }).shipToSnapshot ?? null,
    lines: b.items.map((i) => ({ description: i.description, hsn: i.hsn ?? "", qty: String(Number(i.qty)), unit: i.unit, rate: Number(i.rate) / 100, discountPct: i.discountPct ? Number(i.discountPct) : 0, gstRate: i.gstRate != null ? Number(i.gstRate) : null })),
    extras: (b.extraCharges ?? []).map((x) => ({ label: x.label, amount: Number(x.amount) / 100 })),
    totals: { taxMode: b.taxMode, discountAmt: b.discountAmt, taxableValue: b.taxableValue, cgst: b.cgst, sgst: b.sgst, igst: b.igst, roundOff: b.roundOff, total: b.total, amountInWords: b.amountInWords },
    notes: b.notes ?? "", terms: b.terms ?? "", placeOfSupply: b.placeOfSupply, poNo: b.poNo ?? "", vehicleNo: b.vehicleNo ?? "", ewayBillNo: b.ewayBillNo ?? "",
  };
  const owing = b.payment && BigInt(b.payment.outstanding) > 0n;

  return (
    <>
      <CreatedBanner bill={{ id: b.id, number: b.number }} />
      <PageHeader title={b.number} description={`${b.customer.name} · ${shortDate(b.date)} · due ${shortDate(b.dueDate)}`}
        actions={<>
          <Can p="billing:bill">{b.status === "ACTIVE" && <Link href={`/billing/bills/${id}/edit`}><Button size="sm" variant="outline"><Pencil size={15} />Edit</Button></Link>}</Can>
          <Can p="billing:payment">{b.status === "ACTIVE" && owing && <Button size="sm" onClick={() => setPaying(true)}><HandCoins size={15} />Record payment</Button>}</Can>
        </>} />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className={b.status === "VOID" ? "opacity-60" : ""}><BillPaper d={paper} /></div>
        <aside className="space-y-5">
          <Panel title="Status">
            <div className="space-y-3 p-5 text-sm">
              <div className="flex items-center justify-between"><span className="text-muted">Payment</span><BillStatusPill bill={b} /></div>
              <div className="flex items-center justify-between"><span className="text-muted">Total</span><Amount paise={b.total} className="text-lg font-bold" /></div>
              {b.payment && b.status === "ACTIVE" && <>
                <div className="flex items-center justify-between"><span className="text-muted">Paid</span><Amount paise={b.payment.paid} tone="in" /></div>
                <div className="flex items-center justify-between border-t border-border pt-3"><span className="font-medium">Outstanding</span><Amount paise={b.payment.outstanding} className="font-bold" /></div>
              </>}
              {b.status === "VOID" && <p className="rounded-lg bg-red-50 px-3 py-2 text-danger">Voided{b.voidReason ? `: ${b.voidReason}` : ""}</p>}
              <p className="text-xs text-muted">Customer: <Link className="font-medium text-brand" href={`/billing/customers/${b.customer.id}`}>{b.customer.name}</Link>{b.challans.length > 0 && ` · from ${b.challans.length} challan${b.challans.length === 1 ? "" : "s"}`}</p>
            </div>
          </Panel>
          <Panel title="Download, print, share"><div className="p-5"><DesktopBillActions billId={b.id} number={b.number} gst={gst} /></div></Panel>
          {b.status === "ACTIVE" && (
            <Panel title="Look">
              <div className="space-y-4 p-5">
                <div className="inline-flex rounded-lg bg-surface p-0.5 text-sm font-medium" role="radiogroup" aria-label="Template">{TEMPLATES.map(([k, l]) => <button key={k} role="radio" aria-checked={b.templateKey === k} onClick={() => style.mutate({ templateKey: k })} className={`rounded-md px-3 py-1.5 ${b.templateKey === k ? "bg-bg shadow-sm" : "text-muted"}`}>{l}</button>)}</div>
                <div className="flex gap-2" role="radiogroup" aria-label="Accent colour">{ACCENTS.map((c) => <button key={c} role="radio" aria-checked={b.accentColor === c} aria-label={c} onClick={() => style.mutate({ accentColor: c })} className={`size-7 rounded-full ring-offset-2 ${b.accentColor === c ? "ring-2 ring-ink" : ""}`} style={{ background: c }} />)}</div>
              </div>
            </Panel>
          )}
          <Can p="billing:void">{b.status === "ACTIVE" && <Button variant="outline" className="w-full text-danger" onClick={() => setVoiding(true)}>Void this bill</Button>}</Can>
        </aside>
      </div>
      {paying && <PaymentDialog open onClose={() => setPaying(false)} customer={b.customer} billId={b.id} />}
      <ReasonModal open={voiding} onClose={() => setVoiding(false)} title="Void this bill" description="Its challans go back to open so you can bill them again." confirmLabel="Void bill" danger busy={voidM.isPending}
        onConfirm={(reason) => voidM.mutate(reason, { onSuccess: () => { toast("Bill voided"); setVoiding(false); }, onError: (e) => toast(e instanceof ApiError ? e.message : "Failed", { tone: "error" }) })} />
    </>
  );
}
