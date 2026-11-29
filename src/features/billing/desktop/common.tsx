"use client";
import { CustomerPicker as MobileCustomerPicker } from "@/features/billing/mobile/customer-picker";
import { openShare } from "@/features/share/store";
import { Download, Loader2, Printer, Share2 } from "lucide-react";
import { useBillPdf } from "../use-bill-pdf";
import { addDays, isoDate } from "@/shared/dates";
import { cn } from "@/ui/cn";
import { Amount } from "@/ui/mobile/money";
import { toast } from "@/ui/mobile/toast";
import { Button } from "@/ui/primitives/button";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/shared/api-client";
import type { BillRow, Challan, CustomerDetail } from "../types";

/** Customer details, fetched only when an id is given. */
export const useCustomerInfo = (id: string | null) => useQuery({ queryKey: ["customer", id], enabled: !!id, queryFn: () => api.get<CustomerDetail>(`/api/v1/customers/${id}`) });

export const Money = Amount;

const tone = {
  green: "bg-green-50 text-success", red: "bg-red-50 text-danger", amber: "bg-amber-50 text-warning", gray: "bg-surface text-muted", brand: "bg-brand-soft text-brand",
};
export const Pill = ({ tone: t, children }: { tone: keyof typeof tone; children: React.ReactNode }) => (
  <span className={cn("inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold", tone[t])}>{children}</span>
);

/** Deleted, Paid, Overdue, Part paid or Unpaid. */
export function BillStatusPill({ bill }: { bill: Pick<BillRow, "status" | "payment"> }) {
  if (bill.status === "VOID") return <Pill tone="red">Deleted</Pill>;
  const p = bill.payment;
  if (!p) return null;
  if (p.status === "paid") return <Pill tone="green">Paid</Pill>;
  if (p.daysOverdue > 0) return <Pill tone="red">Overdue</Pill>;
  return p.status === "partial" ? <Pill tone="amber">Part paid</Pill> : <Pill tone="gray">Unpaid</Pill>;
}

export function ChallanStatusPill({ status }: { status: Challan["status"] }) {
  const map = { OPEN: ["amber", "Open"], BILLED: ["green", "Billed"], PAPER_ONLY: ["gray", "Paper only"], VOID: ["red", "Deleted"] } as const;
  const [t, label] = map[status];
  return <Pill tone={t}>{label}</Pill>;
}

export { useDebounced } from "@/shared/use-debounced";

/** A row of filter tabs (All / Unpaid / ...). */
export function FilterTabs<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: readonly (readonly [T, string])[] }) {
  return (
    <div role="tablist" className="inline-flex rounded-lg bg-surface p-0.5 text-sm font-medium">
      {options.map(([v, l]) => (
        <button key={v} role="tab" aria-selected={value === v} onClick={() => onChange(v)} className={cn("rounded-md px-3 py-1.5 transition", value === v ? "bg-bg shadow-sm" : "text-muted hover:text-ink")}>{l}</button>
      ))}
    </div>
  );
}

export const PERIODS = [["month", "This month"], ["last", "Last month"], ["30", "Last 30 days"], ["year", "This year"]] as const;
export function rangeFor(kind: string): [string, string] {
  const now = new Date();
  const today = isoDate(now);
  const first = (y: number, m: number) => isoDate(new Date(y, m, 1));
  if (kind === "last") return [first(now.getFullYear(), now.getMonth() - 1), isoDate(new Date(now.getFullYear(), now.getMonth(), 0))];
  if (kind === "30") return [addDays(today, -29), today];
  if (kind === "year") return [first(now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1, 3), today];
  return [first(now.getFullYear(), now.getMonth()), today];
}

/** Customer drop-down: search your customers, or add a new one right there. */
export function CustomerPicker({ value, onChange, label = "Customer", autoFocus }: { value: { id: string; name: string } | null; onChange: (c: { id: string; name: string } | null) => void; label?: string; autoFocus?: boolean }) {
  return (
    <div>
      <span className="mb-1.5 block text-sm font-medium">{label}</span>
      <MobileCustomerPicker dense autoFocus={autoFocus} value={value?.id ?? ""} name={value?.name ?? ""} onChange={(id, name) => onChange(id ? { id, name } : null)} />
    </div>
  );
}

/** Save rows as a CSV file in the browser. */
export function downloadCsv(filename: string, header: string[], rows: (string | number)[][]) {
  const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
  const body = [header, ...rows].map((r) => r.map(esc).join(",")).join("\n");
  const url = URL.createObjectURL(new Blob([body], { type: "text/csv" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: filename });
  a.click();
  URL.revokeObjectURL(url);
}

/** Rupees as a plain number string for CSV and inputs: "123450" paise → "1234.50". */
export const rupees = (p: string | bigint) => (Number(p) / 100).toFixed(2);

/** Download / Print / Share the bill PDF. A GST invoice is always the Original copy. */
export function DesktopBillActions({ billId, number, gst }: { billId: string; number: string; gst: boolean }) {
  const copy = gst ? "original" : "none";
  const url = (download = false) => `/api/v1/bills/${billId}/pdf?copy=${copy}${download ? "&download=1" : ""}`;
  const blob = async () => { const r = await fetch(url()); if (!r.ok) throw new Error("pdf"); return r.blob(); };
  const pdf = useBillPdf(billId, number, copy);

  async function run(kind: "print" | "download" | "share") {
    try {
      if (kind === "download") { window.location.assign(url(true)); return; }
      if (kind === "share") {
        // The PDF file itself through the computer's share sheet. Browsers without file sharing save the PDF instead.
        if (!(await pdf.share())) { window.location.assign(url(true)); toast("This browser can't share files. The PDF is saved, attach it to your message."); }
        return;
      }
      const b = await blob();
      const frame = document.createElement("iframe");
      frame.style.cssText = "position:fixed;width:0;height:0;border:0;opacity:0";
      frame.src = URL.createObjectURL(b);
      frame.onload = () => { frame.contentWindow?.focus(); frame.contentWindow?.print(); setTimeout(() => { frame.remove(); URL.revokeObjectURL(frame.src); }, 60_000); };
      document.body.appendChild(frame);
    } catch (e) {
      if ((e as Error)?.name !== "AbortError") toast("Could not prepare the PDF", { tone: "error" });
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button size="sm" variant="outline" onClick={() => run("download")}><Download size={15} />PDF</Button>
      <Button size="sm" variant="outline" onClick={() => run("print")}><Printer size={15} />Print</Button>
      <Button size="sm" variant="outline" disabled={pdf.waiting} onClick={() => run("share")}>{pdf.waiting ? <Loader2 size={15} className="animate-spin" /> : <Share2 size={15} />}{pdf.waiting ? `Preparing… ${pdf.seconds}s` : "Share PDF"}</Button>
    </div>
  );
}

/** Open a clean printable window with a title and an HTML table body, then print it. */
export function printHtml(title: string, html: string) {
  const w = window.open("", "_blank", "width=900,height=700");
  if (!w) return toast("Allow pop-ups to print", { tone: "error" });
  w.document.write(`<!doctype html><title>${title}</title><style>body{font:13px system-ui;margin:32px;color:#0f172a}h1{font-size:18px;margin:0 0 4px}table{width:100%;border-collapse:collapse;margin-top:16px}th,td{padding:6px 8px;border-bottom:1px solid #e6e8ec;text-align:left}th{background:#f7f8fa;font-size:11px;text-transform:uppercase;color:#64748b}td.r,th.r{text-align:right}</style><h1>${title}</h1>${html}`);
  w.document.close();
  w.focus();
  w.print();
}

/** Opens the share menu (WhatsApp, Email, Copy, device share). */
export async function shareText(title: string, text: string, phone?: string | null) {
  openShare({ title, text, phone });
}
