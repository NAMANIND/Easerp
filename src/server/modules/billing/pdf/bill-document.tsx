import path from "node:path";
import { Document, Font, Image, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import { formatINR } from "@/shared/money";

// The fonts live in /assets/fonts (copied from @expo-google-fonts/noto-sans, which has the ₹ glyph) so a deployed
// build always has them; next.config.ts lists them for the PDF routes' file tracing.
const font = (file: string) => path.join(process.cwd(), "assets", "fonts", file);
Font.register({
  family: "Noto",
  fonts: [
    { src: font("NotoSans_400Regular.ttf"), fontWeight: 400 },
    { src: font("NotoSans_600SemiBold.ttf"), fontWeight: 600 },
    { src: font("NotoSans_700Bold.ttf"), fontWeight: 700 },
  ],
});

export type TemplateKey = "classic" | "modern" | "compact";
export type CopyLabel = "Original for Recipient" | "Duplicate for Transporter" | "Triplicate for Supplier" | null;

/** An image the PDF can embed (react-pdf supports PNG and JPEG). */
export interface PdfImage { data: Buffer; format: "png" | "jpg" }

export interface PdfBill {
  /** Company logo and signature, loaded by the renderer; either can be missing. */
  logo?: PdfImage | null; signature?: PdfImage | null;
  number: string; type: "GST_INVOICE" | "SIMPLE"; date: string; /** When the bill was saved. */ createdAt?: string | null; dueDate: string; taxMode: "NONE" | "CGST_SGST" | "IGST";
  templateKey: TemplateKey; accentColor: string; placeOfSupply: string | null; reverseCharge: boolean;
  poNo: string | null; vehicleNo: string | null; ewayBillNo: string | null;
  supplier: { name: string; address?: string | null; gstin?: string | null; stateCode?: string | null; pan?: string | null; phone?: string | null; email?: string | null; bankDetails?: string | null; upiId?: string | null };
  shipTo?: { name: string; address?: string | null; gstin?: string | null; stateCode?: string | null } | null;
  buyer: { name: string; address?: string | null; gstin?: string | null; stateCode?: string | null; phone?: string | null };
  items: { description: string; hsn: string | null; qty: string; unit: string; rate: string; discountPct: string | null; taxable: string; gstRate: string | null; tax: string; amount: string }[];
  hsnSummary: { hsn: string; gstRate: number; taxable: string; cgst: string; sgst: string; igst: string; tax: string }[];
  subtotal: string; discountAmt: string; cgst: string; sgst: string; igst: string; roundOff: string; total: string;
  extraCharges: { label: string; amount: string; gstRate?: number | null }[] | null;
  amountInWords: string; notes: string | null; terms: string | null; footer: string | null; declaration: string | null;
}

const inr = (p: string | bigint) => formatINR(p, { decimals: true });
const IST = "Asia/Kolkata";
const istDay = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: IST });
/** The bill date, plus the time it was saved when that was the same day. */
export function fmtDateTime(date: string, createdAt?: string | null): string {
  const day = fmtDate(date);
  if (!createdAt) return day;
  const saved = new Date(createdAt);
  if (istDay(saved) !== date.slice(0, 10)) return day;
  return `${day}, ${saved.toLocaleTimeString("en-IN", { timeZone: IST, hour: "numeric", minute: "2-digit", hour12: true }).replace(/\s?([ap])m/i, (_, x: string) => ` ${x.toLowerCase()}m`)}`;
}
const fmtDate = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });

/** One layout, three looks. `classic` = ruled table, `modern` = accent header band, `compact` = dense, smaller type. */
export function BillDocument({ bill, copies }: { bill: PdfBill; copies: CopyLabel[] }) {
  const t = bill.templateKey;
  const a = bill.accentColor;
  const base = t === "compact" ? 8 : 9;
  const s = StyleSheet.create({
    page: { fontFamily: "Noto", fontSize: base, padding: t === "compact" ? 24 : 32, color: "#0f172a", lineHeight: 1.35 },
    band: { backgroundColor: t === "modern" ? a : "transparent", color: t === "modern" ? "#fff" : "#0f172a", padding: t === "modern" ? 12 : 0, borderRadius: t === "modern" ? 6 : 0, marginBottom: 10, borderBottomWidth: t === "classic" ? 2 : 0, borderBottomColor: a, paddingBottom: t === "classic" ? 8 : t === "modern" ? 12 : 4 },
    row: { flexDirection: "row" },
    title: { fontSize: t === "compact" ? 13 : 17, fontWeight: 700, lineHeight: 1.25, marginBottom: 3 },
    muted: { color: t === "modern" ? "#e2e8f0" : "#64748b" },
    mutedDark: { color: "#64748b" },
    box: { borderWidth: 1, borderColor: "#e2e8f0", borderRadius: 4, padding: 8, flex: 1 },
    h: { fontSize: base - 1, fontWeight: 700, color: a, textTransform: "uppercase", marginBottom: 3 },
    th: { fontWeight: 700, backgroundColor: t === "classic" ? "#f1f5f9" : a, color: t === "classic" ? "#0f172a" : "#fff", padding: 4 },
    td: { padding: 4, borderBottomWidth: 0.5, borderBottomColor: "#e2e8f0" },
    right: { textAlign: "right" },
  });
  const gst = bill.type === "GST_INVOICE";
  const cols = gst
    ? [["#", 18], ["Description", 0], ["HSN", 38], ["Qty", 46], ["Rate", 46], ["Taxable", 50], ["GST", 28], ["Amount", 56]] as const
    : [["#", 18], ["Description", 0], ["Qty", 40], ["Unit", 34], ["Rate", 56], ["Amount", 66]] as const;
  const cell = (w: number) => (w ? { width: w } : { flex: 1 });
  const supplierState = bill.supplier.stateCode ? `State ${bill.supplier.stateCode}` : null;

  const pages = copies.length ? copies : [null];
  return (
    <Document title={`Bill ${bill.number}`} author={bill.supplier.name}>
      {pages.map((copy, ci) => (
        <Page key={ci} size="A4" style={s.page}>
          <View style={s.band}>
            <View style={s.row}>
              <View style={{ flex: 1 }}>
                <Text style={s.title}>{gst ? "TAX INVOICE" : "BILL"}</Text>
                <Text style={[s.muted, { marginTop: 2 }]}>No. {bill.number} · {fmtDateTime(bill.date, bill.createdAt)}{bill.dueDate ? ` · Due ${fmtDate(bill.dueDate)}` : ""}</Text>
              </View>
              <View style={{ alignItems: "flex-end" }}>
                {bill.logo && <Image src={bill.logo} style={{ height: t === "compact" ? 24 : 34, width: 130, objectFit: "contain", objectPositionX: "right", marginBottom: 4 }} />}
                <Text style={{ fontSize: base + 3, fontWeight: 700 }}>{bill.supplier.name}</Text>
                {copy && <Text style={[s.muted, { marginTop: 2 }]}>{copy}</Text>}
              </View>
            </View>
          </View>

          <View style={[s.row, { gap: 8, marginBottom: 8 }]}>
            <View style={s.box}>
              <Text style={s.h}>From</Text>
              <Text style={{ fontWeight: 600 }}>{bill.supplier.name}</Text>
              {bill.supplier.address && <Text>{bill.supplier.address}</Text>}
              {gst && bill.supplier.gstin && <Text>GSTIN: {bill.supplier.gstin}{supplierState ? ` · ${supplierState}` : ""}</Text>}
              {bill.supplier.pan && <Text>PAN: {bill.supplier.pan}</Text>}
              {bill.supplier.phone && <Text>Phone: {bill.supplier.phone}</Text>}
            </View>
            <View style={s.box}>
              <Text style={s.h}>Bill to</Text>
              <Text style={{ fontWeight: 600 }}>{bill.buyer.name}</Text>
              {bill.buyer.address && <Text>{bill.buyer.address}</Text>}
              {gst && bill.buyer.gstin && <Text>GSTIN: {bill.buyer.gstin}{bill.buyer.stateCode ? ` · State ${bill.buyer.stateCode}` : ""}</Text>}
              {bill.buyer.phone && <Text>Phone: {bill.buyer.phone}</Text>}
              {gst && bill.placeOfSupply && <Text style={s.mutedDark}>Place of supply: {bill.placeOfSupply}{bill.reverseCharge ? " · Reverse charge: Yes" : ""}</Text>}
              {gst && bill.shipTo && (
                <View style={{ marginTop: 5, paddingTop: 4, borderTopWidth: 0.5, borderTopColor: "#e2e8f0" }}>
                  <Text style={s.h}>Ship to</Text>
                  <Text style={{ fontWeight: 600 }}>{bill.shipTo.name}</Text>
                  {bill.shipTo.address && <Text>{bill.shipTo.address}</Text>}
                  {bill.shipTo.gstin && <Text>GSTIN: {bill.shipTo.gstin}{bill.shipTo.stateCode ? ` · State ${bill.shipTo.stateCode}` : ""}</Text>}
                </View>
              )}
              {(bill.poNo || bill.vehicleNo || bill.ewayBillNo) && <Text style={s.mutedDark}>{[bill.poNo && `PO ${bill.poNo}`, bill.vehicleNo && `Vehicle ${bill.vehicleNo}`, bill.ewayBillNo && `E-way ${bill.ewayBillNo}`].filter(Boolean).join(" · ")}</Text>}
            </View>
          </View>

          <View style={[s.row, s.th]}>
            {cols.map(([name, w], i) => <Text key={name} style={[cell(w), i > 1 || name === "Rate" ? s.right : {}]}>{name}</Text>)}
          </View>
          {bill.items.map((it, i) => (
            <View key={i} style={s.row} wrap={false}>
              {gst ? (
                <>
                  <Text style={[s.td, cell(18)]}>{i + 1}</Text>
                  <Text style={[s.td, cell(0)]}>{it.description}</Text>
                  <Text style={[s.td, cell(38), s.right]}>{it.hsn ?? ""}</Text>
                  <Text style={[s.td, cell(46), s.right]}>{it.qty} {it.unit}</Text>
                  <Text style={[s.td, cell(46), s.right]}>{inr(it.rate)}</Text>
                  <Text style={[s.td, cell(50), s.right]}>{inr(it.taxable)}</Text>
                  <Text style={[s.td, cell(28), s.right]}>{it.gstRate ? `${Number(it.gstRate)}%` : "—"}</Text>
                  <Text style={[s.td, cell(56), s.right]}>{inr(it.amount)}</Text>
                </>
              ) : (
                <>
                  <Text style={[s.td, cell(18)]}>{i + 1}</Text>
                  <Text style={[s.td, cell(0)]}>{it.description}</Text>
                  <Text style={[s.td, cell(40), s.right]}>{it.qty}</Text>
                  <Text style={[s.td, cell(34), s.right]}>{it.unit}</Text>
                  <Text style={[s.td, cell(56), s.right]}>{inr(it.rate)}</Text>
                  <Text style={[s.td, cell(66), s.right]}>{inr(it.amount)}</Text>
                </>
              )}
            </View>
          ))}

          <View style={[s.row, { marginTop: 10, gap: 12 }]} wrap={false}>
            <View style={{ flex: 1 }}>
              <Text style={s.h}>Amount in words</Text>
              <Text style={{ fontWeight: 600 }}>{bill.amountInWords}</Text>
              {gst && bill.taxMode !== "NONE" && (
                <Text style={[s.mutedDark, { marginTop: 4 }]}>{bill.taxMode === "CGST_SGST" ? "CGST + SGST applied (same state)" : "IGST applied (inter-state)"}</Text>
              )}
              {bill.notes && <Text style={{ marginTop: 6 }}>{bill.notes}</Text>}
            </View>
            <View style={{ width: 190 }}>
              {([["Subtotal", bill.subtotal, true], ["Discount", `-${bill.discountAmt}`, BigInt(bill.discountAmt) > 0n],
                ...(bill.extraCharges ?? []).map((c) => [c.label, c.amount, true] as const),
                ["CGST", bill.cgst, bill.taxMode === "CGST_SGST"], ["SGST", bill.sgst, bill.taxMode === "CGST_SGST"], ["IGST", bill.igst, bill.taxMode === "IGST"],
                ["Round off", bill.roundOff, BigInt(bill.roundOff) !== 0n]] as const).filter((r) => r[2]).map(([l, v]) => (
                <View key={l} style={[s.row, { justifyContent: "space-between", paddingVertical: 1.5 }]}>
                  <Text style={s.mutedDark}>{l}</Text><Text>{String(v).startsWith("-") ? `-${inr(String(v).slice(1))}` : inr(v)}</Text>
                </View>
              ))}
              <View style={[s.row, { justifyContent: "space-between", marginTop: 4, paddingTop: 4, borderTopWidth: 1, borderTopColor: a }]}>
                <Text style={{ fontWeight: 700, fontSize: base + 2 }}>Total</Text><Text style={{ fontWeight: 700, fontSize: base + 2 }}>{inr(bill.total)}</Text>
              </View>
            </View>
          </View>

          {gst && bill.taxMode !== "NONE" && bill.hsnSummary.filter((h) => h.gstRate > 0).length > 0 && (
            <View style={{ marginTop: 10 }} wrap={false}>
              <Text style={s.h}>HSN summary</Text>
              <View style={[s.row, { backgroundColor: "#f1f5f9", padding: 3, fontWeight: 700 }]}>
                {["HSN", "Rate", "Taxable", bill.taxMode === "IGST" ? "IGST" : "CGST", ...(bill.taxMode === "IGST" ? [] : ["SGST"]), "Tax"].map((h, i) => <Text key={h} style={i === 0 ? { flex: 1 } : { width: 62, textAlign: "right" }}>{h}</Text>)}
              </View>
              {bill.hsnSummary.filter((h) => h.gstRate > 0).map((h, i) => (
                <View key={i} style={[s.row, { padding: 3, borderBottomWidth: 0.5, borderBottomColor: "#e2e8f0" }]}>
                  <Text style={{ flex: 1 }}>{h.hsn || "—"}</Text>
                  <Text style={{ width: 62, textAlign: "right" }}>{h.gstRate}%</Text>
                  <Text style={{ width: 62, textAlign: "right" }}>{inr(h.taxable)}</Text>
                  <Text style={{ width: 62, textAlign: "right" }}>{inr(bill.taxMode === "IGST" ? h.igst : h.cgst)}</Text>
                  {bill.taxMode !== "IGST" && <Text style={{ width: 62, textAlign: "right" }}>{inr(h.sgst)}</Text>}
                  <Text style={{ width: 62, textAlign: "right" }}>{inr(h.tax)}</Text>
                </View>
              ))}
            </View>
          )}

          <View style={[s.row, { marginTop: 14, gap: 12 }]} wrap={false}>
            <View style={{ flex: 1 }}>
              {(bill.supplier.bankDetails || bill.supplier.upiId) && (<><Text style={s.h}>Bank / UPI</Text>{bill.supplier.bankDetails && <Text>{bill.supplier.bankDetails}</Text>}{bill.supplier.upiId && <Text>UPI: {bill.supplier.upiId}</Text>}</>)}
              {bill.terms && (<><Text style={[s.h, { marginTop: 6 }]}>Terms</Text><Text>{bill.terms}</Text></>)}
              {bill.declaration && <Text style={[s.mutedDark, { marginTop: 6 }]}>{bill.declaration}</Text>}
            </View>
            <View style={{ width: 170, alignItems: "flex-end", justifyContent: "flex-end" }}>
              <Text style={s.mutedDark}>For {bill.supplier.name}</Text>
              {bill.signature ? <Image src={bill.signature} style={{ height: 34, width: 120, objectFit: "contain", objectPositionX: "right" }} /> : <View style={{ height: 34 }} />}
              <Text style={{ borderTopWidth: 0.5, borderTopColor: "#94a3b8", paddingTop: 2 }}>Authorised signatory</Text>
            </View>
          </View>
          {bill.footer && <Text style={[s.mutedDark, { textAlign: "center", marginTop: 10 }]} fixed>{bill.footer}</Text>}
        </Page>
      ))}
    </Document>
  );
}
