"use client";
import { Can } from "@/ui/can";
import { use, useState } from "react";
import Link from "next/link";
import { HandCoins, Pencil } from "lucide-react";
import { PaymentSheet } from "@/features/billing/mobile/payment-sheet";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ApiError } from "@/shared/api-client";
import { useBillingMutation } from "@/features/billing/hooks";
import { shortDate } from "@/shared/dates";
import { AppBar } from "@/ui/mobile/app-bar";
import { Badge, ListSkeleton, Row, Section } from "@/ui/mobile/list";
import { Amount } from "@/ui/mobile/money";
import { toast } from "@/ui/mobile/toast";
import { BillActions } from "@/features/billing/mobile/bill-actions";
import { type PreviewBill } from "@/features/billing/mobile/bill-preview";
import { PdfPreview } from "@/features/billing/pdf-preview";
import { Button } from "@/ui/primitives/button";
import { Field, Input } from "@/ui/primitives/input";
import { Sheet } from "@/ui/primitives/sheet";

interface BillFull extends PreviewBill {
  id: string; dueDate: string; status: "ACTIVE" | "VOID"; roundOff: string;
  customer: { id: string; name: string }; items: { id: string; description: string; qty: string; unit: string; rate: string; amount: string }[];
  payment: { paid: string; outstanding: string; status: string; daysOverdue: number } | null; amountInWords: string; voidReason: string | null;
}

const TEMPLATES = [["classic", "Classic"], ["modern", "Modern"], ["compact", "Compact"]] as const;
const ACCENTS = ["#0f766e", "#1d4ed8", "#7c3aed", "#be123c", "#b45309", "#0f172a"];

export default function BillPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data: b, isLoading } = useQuery({ queryKey: ["bill", id], queryFn: () => api.get<BillFull>(`/api/v1/bills/${id}`) });
  const [voiding, setVoiding] = useState(false);
  const [paying, setPaying] = useState(false);
  const [reason, setReason] = useState("");
  const m = useBillingMutation(() => api.post(`/api/v1/bills/${id}/void`, { reason }));
  const qc = useQueryClient();
  const style = useMutation({ mutationFn: (body: { templateKey?: string; accentColor?: string }) => api.patch(`/api/v1/bills/${id}`, body), onSuccess: () => qc.invalidateQueries({ queryKey: ["bill", id] }), onError: () => toast("Could not change the look", { tone: "error" }) });
  const tone = b?.payment?.status === "paid" ? "success" : b?.payment?.status === "partial" ? "warning" : "danger";
  return (
    <>
      <AppBar back title={b?.number ?? "Bill"} action={b?.status === "ACTIVE" && <Can p="billing:bill"><Link href={`/billing/bills/${id}/edit`} aria-label="Edit bill" className="grid size-11 place-items-center rounded-full text-brand active:bg-surface"><Pencil size={20} /></Link></Can>} />
      {isLoading || !b ? <ListSkeleton rows={3} /> : (
        <main className="space-y-5 pb-10">
          <div className="space-y-1 px-5 text-center">
            <p className="text-muted">{b.customer.name}</p>
            <Amount paise={b.total} className="block text-4xl font-bold" />
            <div className="pt-1">{b.status === "VOID" ? <Badge tone="danger">Deleted</Badge> : <Badge tone={tone}>{b.payment ? (b.payment.status === "unpaid" && b.payment.daysOverdue > 0 ? "overdue" : b.payment.status) : "—"}</Badge>}</div>
            <p className="text-sm text-muted">{shortDate(b.date)} · due {shortDate(b.dueDate)}</p>
          </div>
          {b.status === "ACTIVE" && b.payment && BigInt(b.payment.outstanding) > 0n && (
            <div className="px-4"><Can p="billing:payment"><Button full onClick={() => setPaying(true)}><HandCoins size={20} />Record payment for this bill</Button></Can></div>
          )}
          <BillActions billId={b.id} number={b.number} gst={b.type === "GST_INVOICE"} />
          <Section title="Template">
            <div className="space-y-3 p-4">
              <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Bill template">
                {TEMPLATES.map(([k, l]) => (
                  <button key={k} role="radio" aria-checked={b.templateKey === k} onClick={() => style.mutate({ templateKey: k })}
                    className={`h-11 rounded-xl border text-sm font-semibold transition active:scale-95 ${b.templateKey === k ? "border-brand bg-brand-soft text-brand" : "border-border"}`}>{l}</button>
                ))}
              </div>
              <div className="flex items-center gap-3" role="radiogroup" aria-label="Accent colour">
                {ACCENTS.map((c) => (
                  <button key={c} role="radio" aria-checked={b.accentColor === c} aria-label={c} onClick={() => style.mutate({ accentColor: c })}
                    className={`size-9 rounded-full ring-offset-2 transition active:scale-90 ${b.accentColor === c ? "ring-2 ring-ink" : ""}`} style={{ background: c }} />
                ))}
              </div>
            </div>
          </Section>
          <div className="px-4"><PdfPreview url={`/api/v1/bills/${id}/pdf?copy=none&k=${b.templateKey}${b.accentColor}${b.total}${b.payment?.outstanding ?? ""}${b.status}`} /></div>
          <Section title="Items">
            {b.items.map((i) => <Row key={i.id} chevron={false} title={i.description} subtitle={<>{i.qty} {i.unit} × <Amount paise={i.rate} /></>} trailing={<Amount paise={i.amount} className="font-semibold" />} />)}
          </Section>
          <Section>
            <Row chevron={false} title="Subtotal" trailing={<Amount paise={b.subtotal} />} />
            {b.taxMode === "CGST_SGST" && <><Row chevron={false} title="CGST" trailing={<Amount paise={b.cgst} />} /><Row chevron={false} title="SGST" trailing={<Amount paise={b.sgst} />} /></>}
            {b.taxMode === "IGST" && <Row chevron={false} title="IGST" trailing={<Amount paise={b.igst} />} />}
            <Row chevron={false} title="Paid" trailing={<Amount paise={b.payment?.paid ?? "0"} tone="in" />} />
            <Row chevron={false} title={<span className="font-semibold">Outstanding</span>} trailing={<Amount paise={b.payment?.outstanding ?? "0"} className="font-bold" />} />
          </Section>
          <p className="px-5 text-center text-xs text-muted">{b.amountInWords}</p>
          <Can p="billing:void">{b.status === "ACTIVE" && <div className="px-4"><Button full variant="dangerOutline" onClick={() => setVoiding(true)}>Delete bill</Button></div>}</Can>
        </main>
      )}
      {b && b.payment && <PaymentSheet key={String(paying)} customerId={b.customer.id} name={b.customer.name} due={b.payment.outstanding} billId={b.id} open={paying} onClose={() => setPaying(false)} />}
      <Sheet open={voiding} onClose={() => setVoiding(false)} title="Delete this bill">
        <div className="space-y-4">
          <p className="text-sm text-muted">Its challans go back to open so you can bill them again.</p>
          <Field label="Reason"><Input value={reason} onChange={(e) => setReason(e.target.value)} autoFocus /></Field>
          <Button full variant="danger" size="lg" disabled={reason.trim().length < 3 || m.isPending}
            onClick={() => m.mutate(undefined as never, { onSuccess: () => { toast("Bill deleted"); setVoiding(false); }, onError: (e) => toast(e instanceof ApiError ? e.message : "Failed", { tone: "error" }) })}>
            Delete bill
          </Button>
        </div>
      </Sheet>
    </>
  );
}
