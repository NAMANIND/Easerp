"use client";
import { cn } from "../cn";
import { DateInput } from "../primitives/date-field";
import { Select } from "../primitives/select";

/** Dense desktop form controls (the mobile primitives are tall and touch-sized). */
const base = "w-full rounded-lg border border-border bg-bg px-3 text-sm outline-none placeholder:text-muted/60 focus:border-brand focus:ring-2 focus:ring-brand/20 disabled:bg-surface disabled:text-muted";

export function DInput({ className, ...p }: React.InputHTMLAttributes<HTMLInputElement>) {
  if (p.type === "date" || p.type === "month") {
    const { type, size: _size, ...rest } = p;
    return <DateInput type={type as "date" | "month"} size="md" className={className} {...rest} />;
  }
  return <input className={cn(base, "h-10", className)} {...p} />;
}
export const DTextarea = ({ className, ...p }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) => <textarea className={cn(base, "py-2", className)} {...p} />;
export const DSelect = ({ className, children, size: _size, ...p }: React.SelectHTMLAttributes<HTMLSelectElement>) => <Select size="md" className={className} {...p}>{children}</Select>;

export function DField({ label, hint, error, children, className }: { label: string; hint?: string; error?: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={cn("block space-y-1.5", className)}>
      <span className="text-sm font-medium text-ink">{label}</span>
      {children}
      {hint && !error && <span className="block text-xs text-muted">{hint}</span>}
      {error && <span className="block text-xs text-danger">{error}</span>}
    </label>
  );
}

export function Toggle({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} disabled={disabled} onClick={() => onChange(!checked)}
      className={cn("relative h-6 w-11 shrink-0 rounded-full transition disabled:opacity-50", checked ? "bg-brand" : "bg-border")}>
      <span className={cn("absolute top-0.5 size-5 rounded-full bg-white shadow transition-all", checked ? "left-[22px]" : "left-0.5")} />
    </button>
  );
}
