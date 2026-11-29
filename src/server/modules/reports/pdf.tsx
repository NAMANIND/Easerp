import path from "node:path";
import { createElement } from "react";
import { Document, Font, Page, renderToBuffer, StyleSheet, Text, View } from "@react-pdf/renderer";
import { formatINR } from "@/shared/money";
import type { Cell, ReportDoc } from "./export";

const font = (file: string) => path.join(process.cwd(), "assets", "fonts", file);
Font.register({ family: "Noto", fonts: [
  { src: font("NotoSans_400Regular.ttf"), fontWeight: 400 },
  { src: font("NotoSans_600SemiBold.ttf"), fontWeight: 600 },
  { src: font("NotoSans_700Bold.ttf"), fontWeight: 700 },
] });

const s = StyleSheet.create({
  page: { fontFamily: "Noto", fontSize: 10, padding: 36, color: "#0f172a" },
  firm: { fontSize: 9, color: "#64748b" }, title: { fontSize: 18, fontWeight: 700, marginTop: 2 }, period: { fontSize: 10, color: "#64748b", marginBottom: 14 },
  section: { marginBottom: 14 }, heading: { fontSize: 11, fontWeight: 700, marginBottom: 4 },
  head: { flexDirection: "row", borderBottomWidth: 1, borderBottomColor: "#cbd5e1", paddingBottom: 3, color: "#64748b", fontSize: 8.5 },
  row: { flexDirection: "row", paddingVertical: 3, borderBottomWidth: 0.5, borderBottomColor: "#e2e8f0" },
  foot: { position: "absolute", bottom: 20, left: 36, right: 36, fontSize: 8, color: "#94a3b8", textAlign: "center" },
});
const show = (c: Cell) => (typeof c === "bigint" ? formatINR(c, { decimals: true }) : String(c));

function ReportPdf({ doc }: { doc: ReportDoc }) {
  const generated = new Date().toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
  return (
    <Document title={doc.title}>
      <Page size="A4" style={s.page}>
        <Text style={s.firm}>{doc.firm}</Text>
        <Text style={s.title}>{doc.title}</Text>
        <Text style={s.period}>{doc.from} to {doc.to}</Text>
        {doc.sections.map((sec) => (
          <View key={sec.title} style={s.section} wrap={sec.rows.length > 12}>
            <Text style={s.heading}>{sec.title}</Text>
            <View style={s.head}>{sec.columns.map((c, i) => <Text key={c} style={{ flex: i === 0 ? 3 : 1.4, textAlign: i === 0 ? "left" : "right" }}>{c}</Text>)}</View>
            {sec.rows.map((r, ri) => (
              <View key={ri} style={s.row} wrap={false}>{r.map((c, i) => <Text key={i} style={{ flex: i === 0 ? 3 : 1.4, textAlign: i === 0 ? "left" : "right" }}>{show(c)}</Text>)}</View>
            ))}
          </View>
        ))}
        <Text style={s.foot} fixed>Generated {generated} · Easerp</Text>
      </Page>
    </Document>
  );
}

export const renderReportPdf = (doc: ReportDoc) => renderToBuffer(createElement(ReportPdf, { doc }) as never);
