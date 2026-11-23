"use client";
import { useQuery } from "@tanstack/react-query";
import { api, ApiError } from "@/shared/api-client";
import { shortDate, isoDate } from "@/shared/dates";
import { formatINR } from "@/shared/money";
import { Amount } from "@/ui/mobile/money";
import { Button } from "@/ui/primitives/button";
import { Sheet } from "@/ui/primitives/sheet";

interface Preview {
  customer: { name: string; gstin: string | null }; supplier: { name: string; gstin: string | null };
  taxMode: "NONE" | "CGST_SGST" | "IGST"; rule: string;
  lines: { description: string; qty: string; unit: string; rate: string; hsn: string | null; gstRate: number; taxable: string; tax: string; amount: string }[];
  subtotal: string; discountAmt: string; taxableValue: string; cgst: string; sgst: string; igst: string; roundOff: string; total: string; amountInWords: string;
}

const qty = (q: string) => String(Number(q));
const nonZero = (v: string) => BigInt(v) !== 0n;

/** What the bill will look like, with the final amounts. Nothing is saved until "Create bill". */
export function BillPreviewSheet({ open, onClose, body, type, onConfirm, pending }: {
  open: boolean; onClose: () => void; body: Record<string, unknown> | null; type: "GST_INVOICE" | "SIMPLE"; onConfirm: () => void; pending: boolean;
}) {
  const { data: p, error, isLoading } = useQuery({
    queryKey: ["bill-preview", body],
    queryFn: () => api.post<Preview>("/api/v1/bills/preview", body),
    enabled: open && !!body,
    staleTime: 0,
    retry: false,
  });
  const gst = type === "GST_INVOICE";
  return (
    <Sheet open={open} onClose={onClose} title="Preview">
      <div className="space-y-4">
        {isLoading && <div className="h-64 animate-pulse rounded-xl bg-surface" />}
        {error && <p role="alert" className="rounded-xl bg-danger/10 px-4 py-3 text-sm text-danger">{error instanceof ApiError ? error.message : "Could not prepare the preview"}</p>}
        {p && (
          <div className="overflow-hidden rounded-xl border border-border bg-white text-sm text-ink shadow-sm">
            <div className="space-y-0.5 border-b border-border px-4 py-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">{gst ? "Tax invoice" : "Bill"}</p>
              <p className="text-base font-semibold">{p.supplier.name}</p>
              {gst && p.supplier.gstin && <p className="text-xs text-muted">GSTIN {p.supplier.gstin}</p>}
            </div>
            <div className="flex justify-between gap-4 border-b border-border px-4 py-3">
              <div className="min-w-0"><p className="text-xs text-muted">Bill to</p><p className="truncate font-medium">{p.customer.name}</p>{gst && p.customer.gstin && <p className="text-xs text-muted">GSTIN {p.customer.gstin}</p>}</div>
              <div className="shrink-0 text-right"><p className="text-xs text-muted">Date</p><p className="font-medium">{shortDate(isoDate())}</p><p className="text-xs text-muted">Number on create</p></div>
            </div>
            <div className="divide-y divide-border">
              {p.lines.map((l, i) => (
                <div key={i} className="flex items-start justify-between gap-3 px-4 py-2.5">
                  <div className="min-w-0"><p className="font-medium">{l.description}</p><p className="text-xs text-muted">{qty(l.qty)} {l.unit} × {formatINR(l.rate)}{gst ? ` · GST ${l.gstRate}%${l.hsn ? ` · HSN ${l.hsn}` : ""}` : ""}</p></div>
                  <Amount paise={l.taxable} className="shrink-0 font-medium" />
                </div>
              ))}
            </div>
            <div className="space-y-1.5 border-t border-border bg-surface/50 px-4 py-3">
              <Line label="Subtotal" v={p.subtotal} />
              {nonZero(p.discountAmt) && <Line label="Discount" v={`-${p.discountAmt}`} />}
              {gst && p.taxMode === "CGST_SGST" && <><Line label="CGST" v={p.cgst} /><Line label="SGST" v={p.sgst} /></>}
              {gst && p.taxMode === "IGST" && <Line label="IGST" v={p.igst} />}
              {nonZero(p.roundOff) && <Line label="Round off" v={p.roundOff} />}
              <div className="flex items-baseline justify-between border-t border-border pt-2 text-base font-semibold"><span>Total</span><Amount paise={p.total} className="text-lg" /></div>
              <p className="text-xs text-muted">{p.amountInWords}</p>
              {gst && <p className="text-xs text-muted">{p.rule}</p>}
            </div>
          </div>
        )}
        <Button full size="lg" disabled={!p || pending} onClick={onConfirm}>{pending ? "Creating…" : "Create bill"}</Button>
        <button onClick={onClose} className="w-full py-2 text-sm font-semibold text-muted">Back and edit</button>
      </div>
    </Sheet>
  );
}

function Line({ label, v }: { label: string; v: string }) {
  return <div className="flex justify-between text-muted"><span>{label}</span><span className="text-ink">{v.startsWith("-") ? "−" + formatINR(v.slice(1)) : formatINR(v)}</span></div>;
}
