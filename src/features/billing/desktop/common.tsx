"use client";
import { useEffect, useRef, useState } from "react";
import { Download, Printer, Share2 } from "lucide-react";
import { addDays, isoDate } from "@/shared/dates";
import { cn } from "@/ui/cn";
import { DSelect } from "@/ui/desktop/controls";
import { Amount } from "@/ui/mobile/money";
import { toast } from "@/ui/mobile/toast";
import { Button } from "@/ui/primitives/button";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/shared/api-client";
import { useCustomers } from "../hooks";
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

/** Void, Paid, Overdue, Part paid or Unpaid. */
export function BillStatusPill({ bill }: { bill: Pick<BillRow, "status" | "payment"> }) {
  if (bill.status === "VOID") return <Pill tone="red">Void</Pill>;
  const p = bill.payment;
  if (!p) return null;
  if (p.status === "paid") return <Pill tone="green">Paid</Pill>;
  if (p.daysOverdue > 0) return <Pill tone="red">Overdue</Pill>;
  return p.status === "partial" ? <Pill tone="amber">Part paid</Pill> : <Pill tone="gray">Unpaid</Pill>;
}

export function ChallanStatusPill({ status }: { status: Challan["status"] }) {
  const map = { OPEN: ["amber", "Open"], BILLED: ["green", "Billed"], PAPER_ONLY: ["gray", "Paper only"], VOID: ["red", "Void"] } as const;
  const [t, label] = map[status];
  return <Pill tone={t}>{label}</Pill>;
}

export function useDebounced<T>(value: T, ms = 300) {
  const [v, setV] = useState(value);
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return v;
}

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

/** Searchable customer picker (type to filter, click to choose). */
export function CustomerPicker({ value, onChange, label = "Customer", autoFocus }: { value: { id: string; name: string } | null; onChange: (c: { id: string; name: string } | null) => void; label?: string; autoFocus?: boolean }) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const { data } = useCustomers({ q: useDebounced(q, 200), filter: "" });
  useEffect(() => {
    const close = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);
  return (
    <div ref={box} className="relative">
      <span className="mb-1.5 block text-sm font-medium">{label}</span>
      {value && !open ? (
        <button type="button" onClick={() => { setOpen(true); setQ(""); }} className="flex h-10 w-full items-center justify-between rounded-lg border border-border bg-bg px-3 text-sm hover:bg-surface/60">
          <span className="font-medium">{value.name}</span><span className="text-xs text-brand">Change</span>
        </button>
      ) : (
        <input value={q} autoFocus={autoFocus || open} onFocus={() => setOpen(true)} onChange={(e) => { setQ(e.target.value); setOpen(true); }} placeholder="Search customers…" aria-label={label}
          className="h-10 w-full rounded-lg border border-border bg-bg px-3 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20" />
      )}
      {open && (
        <ul className="absolute z-20 mt-1 max-h-60 w-full overflow-y-auto rounded-lg border border-border bg-bg py-1 shadow-lg">
          {data?.map((c) => (
            <li key={c.id}><button type="button" onClick={() => { onChange({ id: c.id, name: c.name }); setOpen(false); }} className="flex w-full items-center justify-between px-3 py-2 text-left text-sm hover:bg-surface">
              <span>{c.name}</span>{BigInt(c.balance) > 0n && <span className="text-xs text-muted">due <Amount paise={c.balance} /></span>}
            </button></li>
          ))}
          {data?.length === 0 && <li className="px-3 py-3 text-sm text-muted">No customers match.</li>}
        </ul>
      )}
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

const COPIES = [["none", "Plain"], ["original", "Original"], ["duplicate", "Duplicate"], ["triplicate", "Triplicate"], ["all", "All 3 copies"]] as const;

/** Download / Print / Share the bill PDF. Copy labels apply to GST invoices. */
export function DesktopBillActions({ billId, number, gst }: { billId: string; number: string; gst: boolean }) {
  const [copy, setCopy] = useState<(typeof COPIES)[number][0]>(gst ? "original" : "none");
  const url = (download = false) => `/api/v1/bills/${billId}/pdf?copy=${copy}${download ? "&download=1" : ""}`;
  const blob = async () => { const r = await fetch(url()); if (!r.ok) throw new Error("pdf"); return r.blob(); };

  async function run(kind: "print" | "download" | "share") {
    try {
      if (kind === "download") { window.location.assign(url(true)); return; }
      const b = await blob();
      if (kind === "share") {
        const file = new File([b], `${number}.pdf`, { type: "application/pdf" });
        if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: `Bill ${number}` });
        else { window.location.assign(url(true)); toast("Sharing isn't available here, downloading instead"); }
        return;
      }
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
      {gst && <DSelect value={copy} onChange={(e) => setCopy(e.target.value as typeof copy)} className="h-9 w-auto" aria-label="Which copy">{COPIES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</DSelect>}
      <Button size="sm" variant="outline" onClick={() => run("download")}><Download size={15} />PDF</Button>
      <Button size="sm" variant="outline" onClick={() => run("print")}><Printer size={15} />Print</Button>
      <Button size="sm" variant="outline" onClick={() => run("share")}><Share2 size={15} />Share</Button>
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

/** Share text through the system share sheet, falling back to the clipboard. */
export async function shareText(title: string, text: string) {
  try {
    if (navigator.share) await navigator.share({ title, text });
    else { await navigator.clipboard.writeText(text); toast("Copied to the clipboard"); }
  } catch (e) { if ((e as Error)?.name !== "AbortError") toast("Could not share", { tone: "error" }); }
}
