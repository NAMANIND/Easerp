"use client";
import { Download, Loader2, Share2 } from "lucide-react";
import { useExportFile } from "./use-export-file";

export type ReportType = "billing" | "money" | "payroll";
const TITLE: Record<ReportType, string> = { billing: "Billing report", money: "Money report", payroll: "Payroll summary" };

/** Share the report as a PDF, or save it as a CSV for the accountant. Always the period currently on screen. */
export function ReportActions({ type, from, to }: { type: ReportType; from: string; to: string }) {
  const q = (format: string) => `/api/v1/reports/export?type=${type}&format=${format}&from=${from}&to=${to}`;
  const name = `${type}-report-${from}-to-${to}`;
  const pdf = useExportFile(q("pdf"), `${name}.pdf`, "application/pdf", `${TITLE[type]} ${from} to ${to}`);
  const csv = useExportFile(q("csv"), `${name}.csv`, "text/csv", TITLE[type]);
  const cls = "flex h-12 items-center justify-center gap-2 rounded-xl bg-brand-soft text-sm font-semibold text-brand transition active:scale-[0.97] disabled:opacity-60";
  return (
    <div className="mx-4 grid grid-cols-2 gap-2">
      <button className={cls} disabled={pdf.waiting} onClick={() => void pdf.share()}>
        {pdf.waiting ? <Loader2 size={18} className="animate-spin" /> : <Share2 size={18} />}{pdf.waiting ? `Preparing… ${pdf.seconds}s` : "Share PDF"}
      </button>
      <button className={cls} onClick={() => void csv.download()}><Download size={18} />Download CSV</button>
    </div>
  );
}
