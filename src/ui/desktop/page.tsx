"use client";
import { useEffect } from "react";
import { X } from "lucide-react";
import { cn } from "../cn";
import { Skeleton } from "../mobile/list";

export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
      <div><h1 className="text-2xl font-semibold tracking-tight">{title}</h1>{description && <p className="mt-1 text-sm text-muted">{description}</p>}</div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  );
}

export function StatCard({ label, value, hint, loading, compact }: { label: string; value: React.ReactNode; hint?: string; loading?: boolean; compact?: boolean }) {
  return (
    <div className={cn("rounded-xl border border-border bg-bg", compact ? "p-4" : "p-5")}>
      <p className="truncate text-sm text-muted">{label}</p>
      {loading ? <Skeleton className="mt-2 h-8 w-20" /> : <p className={cn("mt-1 font-semibold tracking-tight tabular-nums", compact ? "text-xl" : "text-3xl")}>{value}</p>}
      {hint && <p className="mt-1 truncate text-xs text-muted">{hint}</p>}
    </div>
  );
}

export const Panel = ({ title, action, children, className }: { title?: string; action?: React.ReactNode; children: React.ReactNode; className?: string }) => (
  <section className={cn("rounded-xl border border-border bg-bg", className)}>
    {(title || action) && <header className="flex items-center justify-between border-b border-border px-5 py-3.5"><h2 className="font-semibold">{title}</h2>{action}</header>}
    {children}
  </section>
);

export interface Column<T> { key: string; header: string; cell: (row: T) => React.ReactNode; className?: string; align?: "right" }

/** Simple data table: sticky header, row click, loading skeleton and empty state. */
export function DataTable<T extends { id: string }>({ columns, rows, loading, empty, onRowClick }: { columns: Column<T>[]; rows: T[] | undefined; loading?: boolean; empty?: React.ReactNode; onRowClick?: (row: T) => void }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="border-b border-border bg-surface/60 text-left text-xs font-semibold uppercase tracking-wide text-muted">
          <tr>{columns.map((c) => <th key={c.key} className={cn("px-5 py-3", c.align === "right" && "text-right", c.className)}>{c.header}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-border">
          {loading && Array.from({ length: 5 }, (_, i) => <tr key={i}>{columns.map((c) => <td key={c.key} className="px-5 py-4"><Skeleton className="h-4 w-24" /></td>)}</tr>)}
          {!loading && rows?.map((r) => (
            <tr key={r.id} onClick={onRowClick ? () => onRowClick(r) : undefined} className={cn(onRowClick && "cursor-pointer transition hover:bg-surface/60")}>
              {columns.map((c) => <td key={c.key} className={cn("px-5 py-3.5", c.align === "right" && "text-right", c.className)}>{c.cell(r)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
      {!loading && rows?.length === 0 && <div className="px-5 py-14 text-center text-sm text-muted">{empty ?? "Nothing here yet"}</div>}
    </div>
  );
}

export function StatusPill({ status }: { status: string }) {
  const tone: Record<string, string> = { ACTIVE: "bg-green-50 text-success", SUSPENDED: "bg-amber-50 text-warning", ARCHIVED: "bg-surface text-muted", INVITED: "bg-brand-soft text-brand", DISABLED: "bg-red-50 text-danger" };
  return <span className={cn("inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold", tone[status] ?? "bg-surface text-muted")}>{status.charAt(0) + status.slice(1).toLowerCase()}</span>;
}

/** Centered modal dialog. */
export function Modal({ open, onClose, title, children, width = "max-w-lg" }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode; width?: string }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-4">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div role="dialog" aria-modal="true" aria-label={title} className={cn("relative max-h-[90vh] w-full overflow-y-auto rounded-2xl bg-bg p-6 shadow-2xl", width)}>
        <div className="mb-5 flex items-center justify-between"><h2 className="text-lg font-semibold">{title}</h2><button onClick={onClose} aria-label="Close" className="grid size-8 place-items-center rounded-full text-muted hover:bg-surface"><X size={18} /></button></div>
        {children}
      </div>
    </div>
  );
}

export const relTime = (iso: string) => {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
};
