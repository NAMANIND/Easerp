import { createElement } from "react";
import { renderToBuffer } from "@react-pdf/renderer";
import type { TenantCtx } from "../../../auth/context";
import { loadImageForPdf } from "../../attachments/service";
import { draftBill, getBill, sampleBill } from "../bills";
import type { previewBillBody, sampleBillBody } from "../schemas";
import type { z } from "zod";
import { qrPng, upiAmount, upiPayUrl } from "./upi";
import { BillDocument, type CopyLabel, type PdfBill, type TemplateKey } from "./bill-document";

export type CopyChoice = "none" | "original" | "duplicate" | "triplicate" | "all";
const LABELS: Record<Exclude<CopyChoice, "none" | "all">, CopyLabel> = {
  original: "Original for Recipient", duplicate: "Duplicate for Transporter", triplicate: "Triplicate for Supplier",
};

/** Render a bill to a PDF buffer. `copy` prints one labelled copy, all three, or an unlabelled page. */
export async function renderBillPdf(ctx: TenantCtx, id: string, copy: CopyChoice = "none") {
  const [b, settings] = await Promise.all([getBill(ctx, id), ctx.db.orgSettings.findFirst({})]);
  return renderPdf(ctx, b as unknown as Record<string, any>, settings, copy);
}

/** The same PDF for a bill that is still being written, so the on-screen preview is exactly what will print. */
export async function renderDraftBillPdf(ctx: TenantCtx, input: z.infer<typeof previewBillBody> & { number?: string }, copy: CopyChoice = "none") {
  const [b, settings] = await Promise.all([draftBill(ctx, input), ctx.db.orgSettings.findFirst({})]);
  return renderPdf(ctx, b as unknown as Record<string, any>, settings, copy);
}

/** A sample bill in the business's own details, drawn with the settings form's current choices (not necessarily saved yet). */
export async function renderSampleBillPdf(ctx: TenantCtx, input: z.infer<typeof sampleBillBody>) {
  const [b, settings] = await Promise.all([sampleBill(ctx, { templateKey: input.templateKey, accentColor: input.accentColor, terms: input.terms }), ctx.db.orgSettings.findFirst({})]);
  const bill = b as unknown as Record<string, any>;
  const upiId = input.upiId === undefined ? settings?.upiId ?? null : input.upiId;
  // The form may hold a logo or signature that is uploaded but not saved yet; undefined keeps the saved one.
  bill.supplierSnapshot = {
    ...bill.supplierSnapshot, upiId,
    ...(input.logoId !== undefined ? { logoId: input.logoId } : {}), ...(input.signatureId !== undefined ? { signatureId: input.signatureId } : {}),
  };
  return renderPdf(ctx, bill, {
    upiId, showUpiQr: input.showUpiQr ?? settings?.showUpiQr ?? true,
    billTerms: input.terms ?? settings?.billTerms ?? null, billFooter: input.footer ?? settings?.billFooter ?? null, billDeclaration: input.declaration ?? settings?.billDeclaration ?? null,
  }, "none");
}

async function renderPdf(ctx: TenantCtx, bill: Record<string, any>, settings: { upiId: string | null; showUpiQr: boolean; billTerms: string | null; billFooter: string | null; billDeclaration: string | null } | null, copy: CopyChoice) {
  // The logo and signature come from the bill's own frozen supplier block, so an old bill keeps its look.
  const [logo, signature] = await Promise.all([loadImageForPdf(ctx, bill.supplierSnapshot?.logoId), loadImageForPdf(ctx, bill.supplierSnapshot?.signatureId)]);
  // Pay-by-UPI QR for what is still unpaid (the full total when nothing has been paid yet). None once the bill is paid.
  const vpa = bill.supplierSnapshot?.upiId || settings?.upiId || "";
  const due: bigint = bill.payment ? BigInt(bill.payment.outstanding) : BigInt(bill.total);
  const upiUrl = settings?.showUpiQr !== false && bill.status === "ACTIVE" && vpa
    ? upiPayUrl({ vpa, name: bill.supplierSnapshot?.name ?? "", paise: due, note: `Bill ${bill.number}` }) : null;
  const upi = upiUrl ? { image: { data: await qrPng(upiUrl), format: "png" as const }, amount: upiAmount(due), vpa } : null;
  const data: PdfBill = {
    logo, signature, upi,
    number: bill.number, type: bill.type, date: new Date(bill.date).toISOString(), createdAt: bill.createdAt ? new Date(bill.createdAt).toISOString() : null, dueDate: bill.dueDate ? new Date(bill.dueDate).toISOString() : "", taxMode: bill.taxMode,
    templateKey: bill.templateKey as TemplateKey, accentColor: bill.accentColor, placeOfSupply: bill.placeOfSupply, reverseCharge: bill.reverseCharge,
    poNo: bill.poNo, vehicleNo: bill.vehicleNo, ewayBillNo: bill.ewayBillNo,
    supplier: bill.supplierSnapshot, buyer: bill.buyerSnapshot, shipTo: bill.shipToSnapshot ?? null, items: bill.items.map((i: Record<string, any>) => ({ ...i, qty: String(i.qty), gstRate: i.gstRate == null ? null : String(i.gstRate), discountPct: i.discountPct == null ? null : String(i.discountPct), rate: String(i.rate), taxable: String(i.taxable), tax: String(i.tax), amount: String(i.amount) })), hsnSummary: bill.hsnSummary.map((h: Record<string, any>) => ({ ...h, gstRate: Number(h.gstRate), taxable: String(h.taxable), cgst: String(h.cgst), sgst: String(h.sgst), igst: String(h.igst), tax: String(h.tax) })),
    subtotal: String(bill.subtotal), discountAmt: String(bill.discountAmt), cgst: String(bill.cgst), sgst: String(bill.sgst), igst: String(bill.igst), roundOff: String(bill.roundOff), total: String(bill.total),
    extraCharges: bill.extraCharges ? (bill.extraCharges as Record<string, any>[]).map((c) => ({ label: c.label, amount: String(c.amount), gstRate: c.gstRate })) : null, amountInWords: bill.amountInWords, notes: bill.notes,
    terms: bill.terms ?? settings?.billTerms ?? null, footer: settings?.billFooter ?? null, declaration: settings?.billDeclaration ?? null,
  };
  const copies: CopyLabel[] = copy === "none" ? [] : copy === "all" ? Object.values(LABELS) : [LABELS[copy]];
  const buffer = await renderToBuffer(createElement(BillDocument, { bill: data, copies }) as never);
  return { buffer, filename: `${bill.number}.pdf` };
}
