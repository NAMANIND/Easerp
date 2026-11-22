"use client";
import { attachmentUrl } from "@/features/uploads/upload";
import { useSettings } from "@/features/settings/hooks";
import { formatINR } from "@/shared/money";
import { cn } from "@/ui/cn";

export interface PaperLine { description: string; hsn?: string; qty: string; unit: string; rate: number; discountPct?: number; gstRate?: number | null }
export interface PaperTotals { taxMode: string; subtotal?: string; discountAmt: string; taxableValue: string; cgst: string; sgst: string; igst: string; roundOff: string; total: string; amountInWords: string }
export interface PaperData {
  type: "GST_INVOICE" | "SIMPLE"; number: string; date: string; dueDate?: string; templateKey: string; accentColor: string;
  /** logoId/signatureId: leave out (not null) to use the company's CURRENT ones, e.g. in the editor; saved bills pass their frozen values. */
  supplier: { name: string; address?: string | null; gstin?: string | null; stateCode?: string | null; logoId?: string | null; signatureId?: string | null };
  buyer: { name: string; address?: string | null; gstin?: string | null; stateCode?: string | null } | null;
  shipTo?: { name: string; address?: string | null; gstin?: string | null; stateCode?: string | null } | null;
  lines: PaperLine[]; extras: { label: string; amount: number }[]; totals: PaperTotals | null; notes?: string; terms?: string; placeOfSupply?: string | null; poNo?: string; vehicleNo?: string; ewayBillNo?: string;
}
const inr = (p: string | bigint) => formatINR(p, { decimals: true });
const rs = (n: number) => `₹${n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const day = (d: string) => (d ? new Date(d).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "");

/** A paper-style bill: updates live in the editor and also shows saved bills. Three looks, same as the PDF. */
export function BillPaper({ d }: { d: PaperData }) {
  const { data: settings } = useSettings();
  const logoId = "logoId" in d.supplier ? d.supplier.logoId : settings?.logoId;
  const signatureId = "signatureId" in d.supplier ? d.supplier.signatureId : settings?.signatureId;
  const t = d.templateKey;
  const a = d.accentColor;
  const gst = d.type === "GST_INVOICE";
  const small = t === "compact";
  const head = t === "modern" ? { background: a, color: "#fff" } : t === "classic" ? { borderBottom: `2px solid ${a}` } : { borderBottom: `1px solid ${a}` };
  const lineAmt = (l: PaperLine) => l.rate * Number(l.qty || 0) * (1 - (l.discountPct ?? 0) / 100);
  const T = d.totals;
  return (
    <div className={cn("overflow-hidden rounded-lg border border-border bg-white text-ink shadow-sm", small ? "text-[10px]" : "text-[11px]")}>
      <div className="flex items-start justify-between gap-4 p-5" style={head}>
        <div><p className={cn("font-bold", small ? "text-sm" : "text-lg")}>{gst ? "TAX INVOICE" : "BILL"}</p><p className="opacity-70">{d.number || "—"} · {day(d.date)}{d.dueDate ? ` · Due ${day(d.dueDate)}` : ""}</p></div>
        <div className="flex flex-col items-end gap-1">
          {logoId && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={attachmentUrl(logoId)} alt="Company logo" className="h-10 max-w-[150px] object-contain" />
          )}
          <p className="text-right text-sm font-bold">{d.supplier.name}</p>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-4 px-5 py-3">
        <div><p className="font-bold uppercase" style={{ color: a }}>From</p><p className="font-medium">{d.supplier.name}</p>{d.supplier.address && <p className="text-muted">{d.supplier.address}</p>}{gst && d.supplier.gstin && <p className="text-muted">GSTIN {d.supplier.gstin}</p>}</div>
        <div><p className="font-bold uppercase" style={{ color: a }}>Bill to</p>{d.buyer ? <><p className="font-medium">{d.buyer.name}</p>{d.buyer.address && <p className="text-muted">{d.buyer.address}</p>}{gst && d.buyer.gstin && <p className="text-muted">GSTIN {d.buyer.gstin}</p>}</> : <p className="text-muted">Choose a customer</p>}
          {gst && d.shipTo && <div className="mt-2 border-t border-border/70 pt-2"><p className="font-bold uppercase" style={{ color: a }}>Ship to</p><p className="font-medium">{d.shipTo.name}</p>{d.shipTo.address && <p className="text-muted">{d.shipTo.address}</p>}{d.shipTo.gstin && <p className="text-muted">GSTIN {d.shipTo.gstin}</p>}</div>}
          {gst && (d.placeOfSupply || d.poNo || d.vehicleNo || d.ewayBillNo) && <p className="text-muted">{[d.placeOfSupply && `Place of supply ${d.placeOfSupply}`, d.poNo && `PO ${d.poNo}`, d.vehicleNo && `Vehicle ${d.vehicleNo}`, d.ewayBillNo && `E-way ${d.ewayBillNo}`].filter(Boolean).join(" · ")}</p>}</div>
      </div>
      <table className="w-full">
        <thead><tr className="text-left font-bold" style={t === "classic" ? { background: "#f1f5f9" } : { background: a, color: "#fff" }}>
          <th className="px-5 py-1.5">Item</th>{gst && <th className="py-1.5 pr-2">HSN</th>}<th className="py-1.5 pr-2 text-right">Qty</th><th className="py-1.5 pr-2 text-right">Rate</th>{gst && <th className="py-1.5 pr-2 text-right">GST</th>}<th className="px-5 py-1.5 text-right">Amount</th>
        </tr></thead>
        <tbody>
          {d.lines.map((l, i) => (
            <tr key={i} className="border-b border-border/70 align-top">
              <td className="px-5 py-1.5">{l.description || <span className="text-muted">Item {i + 1}</span>}</td>{gst && <td className="py-1.5 pr-2 text-muted">{l.hsn}</td>}
              <td className="py-1.5 pr-2 text-right tabular-nums">{l.qty} {l.unit}</td><td className="py-1.5 pr-2 text-right tabular-nums">{rs(l.rate)}</td>
              {gst && <td className="py-1.5 pr-2 text-right text-muted">{l.gstRate != null ? `${l.gstRate}%` : "—"}</td>}<td className="px-5 py-1.5 text-right font-medium tabular-nums">{rs(lineAmt(l))}</td>
            </tr>
          ))}
          {d.extras.map((x, i) => <tr key={`x${i}`} className="border-b border-border/70"><td colSpan={gst ? 5 : 3} className="px-5 py-1.5 text-muted">{x.label}</td><td className="px-5 py-1.5 text-right tabular-nums">{rs(x.amount)}</td></tr>)}
        </tbody>
      </table>
      <div className="flex justify-between gap-6 px-5 py-4">
        <p className="max-w-[55%] text-muted">{T?.amountInWords}{d.notes && <><br />{d.notes}</>}</p>
        <div className="min-w-[45%] space-y-0.5 text-right">
          {T && <>
            <p className="text-muted">Taxable {inr(T.taxableValue)}</p>
            {BigInt(T.discountAmt) > 0n && <p className="text-muted">Discount −{inr(T.discountAmt)}</p>}
            {T.taxMode === "CGST_SGST" && <p className="text-muted">CGST {inr(T.cgst)} · SGST {inr(T.sgst)}</p>}
            {T.taxMode === "IGST" && <p className="text-muted">IGST {inr(T.igst)}</p>}
            {BigInt(T.roundOff) !== 0n && <p className="text-muted">Round off {inr(T.roundOff)}</p>}
            <p className="text-base font-bold" style={{ color: a }}>Total {inr(T.total)}</p>
          </>}
        </div>
      </div>
      {d.terms && <p className="border-t border-border/70 px-5 py-3 text-muted">{d.terms}</p>}
      {signatureId && (
        <div className="flex flex-col items-end px-5 pb-4 text-muted">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={attachmentUrl(signatureId)} alt="Signature" className="h-10 max-w-[140px] object-contain" />
          <span className="border-t border-border/70 pt-0.5">Authorised signatory</span>
        </div>
      )}
    </div>
  );
}
