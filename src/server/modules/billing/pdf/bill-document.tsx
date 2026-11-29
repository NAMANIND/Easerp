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

/** The scan-to-pay QR with a caption. */
function UpiQr({ upi, size, align = "flex-start" }: { upi: NonNullable<PdfBill["upi"]>; size: number; align?: "flex-start" | "flex-end" }) {
  return (
    <View style={{ alignItems: align }} wrap={false}>
      <Image src={upi.image} style={{ width: size, height: size }} />
      <Text style={{ fontSize: 7.5, fontWeight: 600, marginTop: 2 }}>Scan to pay ₹{upi.amount} by UPI</Text>
      <Text style={{ fontSize: 7, color: "#64748b" }}>{upi.vpa}</Text>
    </View>
  );
}

/** An image the PDF can embed (react-pdf supports PNG and JPEG). */
export interface PdfImage { data: Buffer; format: "png" | "jpg" }

export interface PdfBill {
  /** Company logo and signature, loaded by the renderer; either can be missing. */
  logo?: PdfImage | null; signature?: PdfImage | null;
  /** Pay-by-UPI QR for the amount still due. Left out when the business has no UPI ID, the option is off, or the bill is paid. */
  upi?: { image: PdfImage; amount: string; vpa: string } | null;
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

/**
 * Three real layouts. `classic` = the traditional boxed tax invoice that fills the page (see ClassicDocument),
 * `modern` = roomy, with a coloured header band, `compact` = dense and small, for short bills.
 */
export function BillDocument({ bill, copies }: { bill: PdfBill; copies: CopyLabel[] }) {
  if (bill.templateKey === "classic") return <ClassicDocument bill={bill} copies={copies} />;
  const t = bill.templateKey;
  const a = bill.accentColor;
  const roomy = t === "modern";
  const base = t === "compact" ? 8 : roomy ? 9.5 : 9;
  const s = StyleSheet.create({
    page: { fontFamily: "Noto", fontSize: base, padding: t === "compact" ? 24 : 32, color: "#0f172a", lineHeight: roomy ? 1.5 : 1.35 },
    band: { backgroundColor: t === "modern" ? a : "transparent", color: t === "modern" ? "#fff" : "#0f172a", padding: t === "modern" ? 16 : 0, borderRadius: t === "modern" ? 6 : 0, marginBottom: roomy ? 16 : 10, borderBottomWidth: 0, borderBottomColor: a, paddingBottom: t === "modern" ? 16 : 4 },
    row: { flexDirection: "row" },
    title: { fontSize: t === "compact" ? 13 : 17, fontWeight: 700, lineHeight: 1.25, marginBottom: 3 },
    muted: { color: t === "modern" ? "#e2e8f0" : "#64748b" },
    mutedDark: { color: "#64748b" },
    box: { borderWidth: 1, borderColor: "#e2e8f0", borderRadius: 4, padding: roomy ? 12 : 8, flex: 1 },
    h: { fontSize: base - 1, fontWeight: 700, color: a, textTransform: "uppercase", marginBottom: 3 },
    th: { fontWeight: 700, backgroundColor: a, color: "#fff", padding: roomy ? 7 : 4 },
    td: { padding: 4, paddingVertical: roomy ? 8 : t === "compact" ? 3 : 4, borderBottomWidth: 0.5, borderBottomColor: "#e2e8f0" },
    right: { textAlign: "right" },
  });
  const gst = bill.type === "GST_INVOICE";
  const cols = gst
    ? [["#", 18], ["Description", 0], ["HSN", 48], ["Qty", 62], ["Rate", 50], ["Taxable", 64], ["GST", 30], ["Amount", 68]] as const
    : [["#", 18], ["Description", 0], ["Qty", 50], ["Unit", 36], ["Rate", 64], ["Amount", 76]] as const;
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

          <View style={[s.row, { gap: roomy ? 12 : 8, marginBottom: roomy ? 14 : 8 }]}>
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
                  <Text style={[s.td, cell(48), s.right]}>{it.hsn ?? ""}</Text>
                  <Text style={[s.td, cell(62), s.right]}>{it.qty} {it.unit}</Text>
                  <Text style={[s.td, cell(50), s.right]}>{inr(it.rate)}</Text>
                  <Text style={[s.td, cell(64), s.right]}>{inr(it.taxable)}</Text>
                  <Text style={[s.td, cell(30), s.right]}>{it.gstRate ? `${Number(it.gstRate)}%` : "—"}</Text>
                  <Text style={[s.td, cell(68), s.right]}>{inr(it.amount)}</Text>
                </>
              ) : (
                <>
                  <Text style={[s.td, cell(18)]}>{i + 1}</Text>
                  <Text style={[s.td, cell(0)]}>{it.description}</Text>
                  <Text style={[s.td, cell(50), s.right]}>{it.qty}</Text>
                  <Text style={[s.td, cell(36), s.right]}>{it.unit}</Text>
                  <Text style={[s.td, cell(64), s.right]}>{inr(it.rate)}</Text>
                  <Text style={[s.td, cell(76), s.right]}>{inr(it.amount)}</Text>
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
              <View style={[s.row, { gap: 10 }]}>
                <View style={{ flex: 1 }}>
                  {(bill.supplier.bankDetails || bill.supplier.upiId) && (<><Text style={s.h}>Bank / UPI</Text>{bill.supplier.bankDetails && <Text>{bill.supplier.bankDetails}</Text>}{bill.supplier.upiId && <Text>UPI: {bill.supplier.upiId}</Text>}</>)}
                </View>
                {bill.upi && <UpiQr upi={bill.upi} size={t === "compact" ? 60 : 70} />}
              </View>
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


/** A cell of the classic grid: a thin rule on its right edge, like the printed invoices customers are used to. */
const RULE = "#334155";

/**
 * Classic: the traditional boxed tax invoice. One bordered frame that runs the full height of the page, supplier /
 * consignee / buyer on the left and the invoice details on the right, an item grid whose column rules run down the
 * whole page (blank space included), tax lines and total at the foot of the grid, the HSN tax table, then the
 * declaration and signature. A short bill still looks like a full, official page.
 */
function ClassicDocument({ bill, copies }: { bill: PdfBill; copies: CopyLabel[] }) {
  const gst = bill.type === "GST_INVOICE";
  const showTax = gst && bill.taxMode !== "NONE";
  const s = StyleSheet.create({
    page: { fontFamily: "Noto", fontSize: 9, padding: 24, color: "#0f172a", lineHeight: 1.35 },
    frame: { borderWidth: 1, borderColor: RULE, flexGrow: 1 },
    row: { flexDirection: "row" },
    label: { fontSize: 7.5, color: "#475569" },
    bold: { fontWeight: 700 },
    cellBox: { padding: 4, borderRightWidth: 0.75, borderRightColor: RULE },
    right: { textAlign: "right" },
  });
  const cols = gst
    ? [["Sl", 24, "center"], ["Description of Goods", 0, "left"], ["HSN/SAC", 56, "left"], ["Quantity", 70, "right"], ["Rate", 52, "right"], ["per", 34, "left"], ["Disc. %", 36, "right"], ["Amount", 76, "right"]] as const
    : [["Sl", 24, "center"], ["Description of Goods", 0, "left"], ["Quantity", 74, "right"], ["Rate", 60, "right"], ["per", 38, "left"], ["Disc. %", 38, "right"], ["Amount", 82, "right"]] as const;
  const amtW = gst ? 76 : 82;
  const w = (n: number) => (n ? { width: n } : { flex: 1 });
  const edge = (i: number) => (i === cols.length - 1 ? {} : { borderRightWidth: 0.75, borderRightColor: RULE });
  const align = (a: "left" | "right" | "center") => ({ textAlign: a });
  const taxLines = ([
    ["Subtotal", bill.subtotal, BigInt(bill.discountAmt) > 0n || (bill.extraCharges?.length ?? 0) > 0],
    ["Less: Discount", `-${bill.discountAmt}`, BigInt(bill.discountAmt) > 0n],
    ...(bill.extraCharges ?? []).map((c) => [c.label, c.amount, true] as const),
    ["C GST", bill.cgst, bill.taxMode === "CGST_SGST"], ["S GST", bill.sgst, bill.taxMode === "CGST_SGST"], ["I GST", bill.igst, bill.taxMode === "IGST"],
    ["R/off", bill.roundOff, BigInt(bill.roundOff) !== 0n],
  ] as const).filter((r) => r[2]);
  const money = (v: string) => (v.startsWith("-") ? `(-)${inr(v.slice(1))}` : inr(v));
  const hsn = bill.hsnSummary.filter((h) => h.gstRate > 0);
  const half = (r: number) => `${r / 2}%`;
  const meta: [string, string | null][] = [
    ["Invoice No.", bill.number], ["Dated", fmtDateTime(bill.date, bill.createdAt)],
    ["Mode/Terms of Payment", bill.dueDate ? `Due ${fmtDate(bill.dueDate)}` : null], ["Buyer's Order No.", bill.poNo],
    ["Vehicle No.", bill.vehicleNo], ["E-way Bill No.", bill.ewayBillNo],
    ...(gst ? ([["Place of Supply", bill.placeOfSupply], ["Reverse Charge", bill.reverseCharge ? "Yes" : null]] as [string, string | null][]) : []),
  ];
  const party = (title: string, p: { name: string; address?: string | null; gstin?: string | null; stateCode?: string | null; phone?: string | null }, last = false) => (
    <View style={{ padding: 5, borderBottomWidth: last ? 0 : 0.75, borderBottomColor: RULE }}>
      {title ? <Text style={s.label}>{title}</Text> : null}
      <Text style={{ fontWeight: 700, fontSize: title ? 9.5 : 11 }}>{p.name}</Text>
      {p.address && <Text>{p.address}</Text>}
      {gst && p.gstin && <Text>GSTIN/UIN: {p.gstin}</Text>}
      {gst && p.stateCode && <Text>State Code: {p.stateCode}</Text>}
      {p.phone && <Text>Phone: {p.phone}</Text>}
    </View>
  );

  const pages = copies.length ? copies : [null];
  return (
    <Document title={`Bill ${bill.number}`} author={bill.supplier.name}>
      {pages.map((copy, ci) => (
        <Page key={ci} size="A4" style={s.page}>
          <View style={[s.row, { alignItems: "flex-end", marginBottom: 4 }]}>
            <View style={{ flex: 1 }} />
            <Text style={{ fontSize: 14, fontWeight: 700 }}>{gst ? "Tax Invoice" : "Bill"}</Text>
            <View style={{ flex: 1, alignItems: "flex-end" }}>{copy && <Text style={{ fontSize: 8, color: "#475569" }}>({copy})</Text>}</View>
          </View>
          <View style={s.frame}>
            {/* Parties on the left, invoice details on the right. */}
            <View style={[s.row, { borderBottomWidth: 0.75, borderBottomColor: RULE }]}>
              <View style={{ width: "52%", borderRightWidth: 0.75, borderRightColor: RULE }}>
                <View style={[s.row, { borderBottomWidth: 0.75, borderBottomColor: RULE }]}>
                  <View style={{ flex: 1 }}>{party("", { ...bill.supplier, phone: bill.supplier.phone }, true)}</View>
                  {bill.logo && <Image src={bill.logo} style={{ height: 40, width: 80, objectFit: "contain", margin: 5 }} />}
                </View>
                {bill.shipTo && party("Consignee (Ship to)", bill.shipTo)}
                {party("Buyer (Bill to)", bill.buyer, true)}
              </View>
              <View style={{ flex: 1, flexDirection: "row", flexWrap: "wrap", alignContent: "flex-start" }}>
                {meta.map(([l, v]) => (
                  <View key={l} style={{ width: "50%", minHeight: 36, padding: 4, borderBottomWidth: 0.75, borderBottomColor: RULE, borderRightWidth: 0.75, borderRightColor: RULE, marginRight: -0.75 }}>
                    <Text style={s.label}>{l}</Text>
                    {v ? <Text style={{ fontWeight: 700 }}>{v}</Text> : null}
                  </View>
                ))}
              </View>
            </View>

            {/* Item grid. The filler row keeps the column rules running to the foot of the page. */}
            <View style={[s.row, { borderBottomWidth: 0.75, borderBottomColor: RULE }]}>
              {cols.map(([name, wd, al], i) => <Text key={name} style={[w(wd), edge(i), align(al), { padding: 4, fontWeight: 600 }]}>{name}</Text>)}
            </View>
            {bill.items.map((it, i) => (
              <View key={i} style={s.row} wrap={false}>
                {(gst
                  ? [String(i + 1), it.description, it.hsn ?? "", `${it.qty} ${it.unit}`, inr(it.rate), it.unit, it.discountPct && Number(it.discountPct) ? `${Number(it.discountPct)}` : "", inr(it.taxable)]
                  : [String(i + 1), it.description, `${it.qty} ${it.unit}`, inr(it.rate), it.unit, it.discountPct && Number(it.discountPct) ? `${Number(it.discountPct)}` : "", inr(it.amount)]
                ).map((v, c) => <Text key={c} style={[w(cols[c]![1]), edge(c), align(cols[c]![2]), { padding: 4, fontWeight: c === 1 ? 700 : 400, paddingBottom: i === bill.items.length - 1 ? 8 : 4 }]}>{v}</Text>)}
              </View>
            ))}
            <View style={[s.row, { flexGrow: 1, minHeight: 40 }]}>
              {cols.map(([name, wd], i) => <View key={name} style={[w(wd), edge(i)]} />)}
            </View>
            {taxLines.length > 0 && (
              <View style={[s.row, { borderTopWidth: 0.75, borderTopColor: RULE }]}>
                <View style={[{ flex: 1, paddingVertical: 4, paddingRight: 6 }, { borderRightWidth: 0.75, borderRightColor: RULE }]}>
                  {taxLines.map(([l]) => <Text key={l} style={[s.right, { fontWeight: 700 }]}>{l}</Text>)}
                </View>
                <View style={{ width: amtW, paddingVertical: 4, paddingRight: 4 }}>
                  {taxLines.map(([l, v]) => <Text key={l} style={[s.right, { fontWeight: 600 }]}>{money(String(v))}</Text>)}
                </View>
              </View>
            )}
            <View style={[s.row, { borderTopWidth: 0.75, borderTopColor: RULE }]}>
              <Text style={[{ flex: 1, padding: 4, fontWeight: 600 }, s.right, { borderRightWidth: 0.75, borderRightColor: RULE }]}>Total</Text>
              <Text style={[{ width: amtW, padding: 4, fontWeight: 700, fontSize: 11 }, s.right]}>{inr(bill.total)}</Text>
            </View>

            <View style={{ padding: 5, borderTopWidth: 0.75, borderTopColor: RULE }} wrap={false}>
              <Text style={s.label}>Amount Chargeable (in words)</Text>
              <Text style={{ fontWeight: 700, fontSize: 10 }}>{bill.amountInWords}</Text>
              {bill.notes && <Text style={{ marginTop: 3 }}>{bill.notes}</Text>}
            </View>

            {showTax && hsn.length > 0 && (
              <View style={{ borderTopWidth: 0.75, borderTopColor: RULE }} wrap={false}>
                {(() => {
                  const igst = bill.taxMode === "IGST";
                  const heads = igst ? ["HSN/SAC", "Taxable Value", "IGST Rate", "IGST Amount", "Total Tax Amount"] : ["HSN/SAC", "Taxable Value", "CGST Rate", "CGST Amount", "SGST Rate", "SGST Amount", "Total Tax Amount"];
                  const cw = (i: number) => (i === 0 ? { flex: 1 } : { width: igst ? 80 : 62 });
                  const body = (h: (typeof hsn)[number]) => igst ? [h.hsn || "—", inr(h.taxable), `${h.gstRate}%`, inr(h.igst), inr(h.tax)] : [h.hsn || "—", inr(h.taxable), half(h.gstRate), inr(h.cgst), half(h.gstRate), inr(h.sgst), inr(h.tax)];
                  const sum = (k: "taxable" | "cgst" | "sgst" | "igst" | "tax") => inr(hsn.reduce((t, h) => t + BigInt(h[k]), 0n));
                  const foot = igst ? ["Total", sum("taxable"), "", sum("igst"), sum("tax")] : ["Total", sum("taxable"), "", sum("cgst"), "", sum("sgst"), sum("tax")];
                  const line = (cells: string[], bold: boolean, key: string, top = false) => (
                    <View key={key} style={[s.row, top ? { borderTopWidth: 0.75, borderTopColor: RULE } : {}]}>
                      {cells.map((c, i) => <Text key={i} style={[cw(i), i < cells.length - 1 ? { borderRightWidth: 0.75, borderRightColor: RULE } : {}, i === 0 ? {} : s.right, { padding: 3, fontSize: 8, fontWeight: bold ? 700 : 400 }]}>{c}</Text>)}
                    </View>
                  );
                  return <>{line(heads, true, "h")}{hsn.map((h, i) => line(body(h), false, `r${i}`, true))}{line(foot, true, "t", true)}</>;
                })()}
              </View>
            )}

            <View style={[s.row, { borderTopWidth: 0.75, borderTopColor: RULE }]} wrap={false}>
              <View style={{ flex: 1, padding: 5, borderRightWidth: 0.75, borderRightColor: RULE }}>
                {bill.supplier.pan && <Text><Text style={s.label}>Company&apos;s PAN: </Text><Text style={{ fontWeight: 700 }}>{bill.supplier.pan}</Text></Text>}
                {(bill.supplier.bankDetails || bill.supplier.upiId) && <Text style={[s.label, { marginTop: 4 }]}>Bank details / UPI</Text>}
                {bill.supplier.bankDetails && <Text>{bill.supplier.bankDetails}</Text>}
                {bill.supplier.upiId && <Text>UPI: {bill.supplier.upiId}</Text>}
                {bill.terms && <><Text style={[s.label, { marginTop: 4 }]}>Terms &amp; conditions</Text><Text>{bill.terms}</Text></>}
                <Text style={[s.label, { marginTop: 4 }]}>Declaration</Text>
                <Text>{bill.declaration ?? "We declare that this invoice shows the actual price of the goods described and that all particulars are true and correct."}</Text>
              </View>
              {bill.upi && (
                <View style={{ width: 96, padding: 5, alignItems: "center", borderRightWidth: 0.75, borderRightColor: RULE }}>
                  <Image src={bill.upi.image} style={{ width: 80, height: 80 }} />
                  <Text style={{ fontSize: 7.5, fontWeight: 600, marginTop: 2, textAlign: "center" }}>Scan to pay ₹{bill.upi.amount}</Text>
                  <Text style={{ fontSize: 7, color: "#64748b", textAlign: "center" }}>by UPI</Text>
                </View>
              )}
              <View style={{ width: bill.upi ? 150 : 200, padding: 5, alignItems: "flex-end", justifyContent: "space-between", minHeight: 90 }}>
                <Text style={{ fontWeight: 700 }}>for {bill.supplier.name}</Text>
                {bill.signature ? <Image src={bill.signature} style={{ height: 36, width: 120, objectFit: "contain", objectPositionX: "right" }} /> : <View style={{ height: 36 }} />}
                <Text>Authorised Signatory</Text>
              </View>
            </View>
          </View>
          <Text style={{ textAlign: "center", fontSize: 8, color: "#475569", marginTop: 4 }}>{bill.footer ? `${bill.footer} · ` : ""}This is a Computer Generated Invoice</Text>
        </Page>
      ))}
    </Document>
  );
}
