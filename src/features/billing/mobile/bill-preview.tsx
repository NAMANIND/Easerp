import { attachmentUrl } from "@/features/uploads/upload";
import { formatINR } from "@/shared/money";
import { cn } from "@/ui/cn";

export interface PreviewBill {
  number: string; type: "GST_INVOICE" | "SIMPLE"; templateKey: string; accentColor: string; taxMode: string;
  supplierSnapshot: { name: string; address?: string | null; gstin?: string | null; logoId?: string | null; signatureId?: string | null };
  buyerSnapshot: { name: string; address?: string | null; gstin?: string | null };
  shipToSnapshot?: { name: string; address?: string | null; gstin?: string | null } | null;
  date: string; total: string; subtotal: string; cgst: string; sgst: string; igst: string;
  items: { id: string; description: string; qty: string; unit: string; amount: string }[];
}
const inr = (p: string) => formatINR(p, { decimals: true });
const day = (d: string) => new Date(d).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });

/** A paper-style on-screen preview. The PDF uses the same three looks. */
export function BillPreview({ bill }: { bill: PreviewBill }) {
  const t = bill.templateKey;
  const a = bill.accentColor;
  const gst = bill.type === "GST_INVOICE";
  const classic = t === "classic";
  const row = t === "modern" ? "py-3" : t === "compact" ? "py-1" : "py-1.5";
  return (
    <div className={cn("mx-4 overflow-hidden border bg-white shadow-sm", classic ? "rounded-sm border-slate-700" : "rounded-xl border-border")}>
      <div className={cn("flex items-start justify-between gap-3 p-4", t === "modern" && "p-5", classic && "border-b border-slate-700")} style={{ borderColor: classic ? undefined : a, background: t === "modern" ? a : undefined, color: t === "modern" ? "#fff" : undefined }}>
        <div><p className={cn("font-bold", t === "compact" ? "text-sm" : "text-lg")}>{gst ? "TAX INVOICE" : "BILL"}</p><p className="text-xs opacity-70">{bill.number} · {day(bill.date)}</p></div>
        <div className="flex flex-col items-end gap-1">
          {bill.supplierSnapshot.logoId && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={attachmentUrl(bill.supplierSnapshot.logoId)} alt="Company logo" className="h-8 max-w-[110px] object-contain" />
          )}
          <p className="text-right text-sm font-bold">{bill.supplierSnapshot.name}</p>
        </div>
      </div>
      <div className={cn("grid grid-cols-2 gap-3 px-4 py-3", t === "compact" ? "text-[10px]" : "text-xs")}>
        <div><p className="font-bold uppercase" style={{ color: a }}>From</p><p>{bill.supplierSnapshot.name}</p>{bill.supplierSnapshot.gstin && gst && <p className="text-muted">GSTIN {bill.supplierSnapshot.gstin}</p>}</div>
        <div><p className="font-bold uppercase" style={{ color: a }}>Bill to</p><p>{bill.buyerSnapshot.name}</p>{bill.buyerSnapshot.gstin && gst && <p className="text-muted">GSTIN {bill.buyerSnapshot.gstin}</p>}</div>
      </div>
      {gst && bill.shipToSnapshot && (
        <div className={cn("px-4 pb-3", t === "compact" ? "text-[10px]" : "text-xs")}>
          <p className="font-bold uppercase" style={{ color: a }}>Ship to</p>
          <p>{bill.shipToSnapshot.name}{bill.shipToSnapshot.address ? ` · ${bill.shipToSnapshot.address}` : ""}</p>
          {bill.shipToSnapshot.gstin && <p className="text-muted">GSTIN {bill.shipToSnapshot.gstin}</p>}
        </div>
      )}
      <div className={cn(t === "compact" ? "text-[10px]" : "text-xs")}>
        <div className="flex px-4 py-1.5 font-bold" style={classic ? { borderBlock: "1px solid #334155" } : { background: a, color: "#fff" }}><span className="flex-1">Item</span><span className="w-24 text-right">Amount</span></div>
        {bill.items.map((i) => (
          <div key={i.id} className={cn("flex px-4", row, !classic && "border-b border-border/70")}><span className="flex-1">{i.description} <span className="text-muted">× {i.qty} {i.unit}</span></span><span className="w-24 text-right tabular-nums">{inr(i.amount)}</span></div>
        ))}
        {classic && <div className="h-28" />}
        <div className={cn("space-y-0.5 px-4 py-3 text-right", classic && "border-t border-slate-700")}>
          <p className="text-muted">Subtotal {inr(bill.subtotal)}</p>
          {bill.taxMode === "CGST_SGST" && <p className="text-muted">CGST {inr(bill.cgst)} · SGST {inr(bill.sgst)}</p>}
          {bill.taxMode === "IGST" && <p className="text-muted">IGST {inr(bill.igst)}</p>}
          <p className="text-base font-bold" style={{ color: a }}>Total {inr(bill.total)}</p>
        </div>
        {bill.supplierSnapshot.signatureId && (
          <div className="flex flex-col items-end px-4 pb-3 text-muted">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={attachmentUrl(bill.supplierSnapshot.signatureId)} alt="Signature" className="h-9 max-w-[120px] object-contain" />
            <span className="border-t border-border pt-0.5 text-[10px]">Authorised signatory</span>
          </div>
        )}
      </div>
    </div>
  );
}
