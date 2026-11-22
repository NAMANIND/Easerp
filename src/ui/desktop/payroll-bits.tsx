"use client";
import { cn } from "../cn";
import { DInput } from "./controls";

/** ₹ amount input for desktop dialogs. Holds a string like "1234.50"; convert with toPaise() on submit. */
export function RupeeInput({ value, onChange, autoFocus, placeholder = "0", className }: { value: string; onChange: (v: string) => void; autoFocus?: boolean; placeholder?: string; className?: string }) {
  return (
    <div className={cn("relative", className)}>
      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted">₹</span>
      <DInput inputMode="decimal" autoFocus={autoFocus} placeholder={placeholder} value={value} aria-label="Amount" className="pl-7 font-semibold tabular-nums"
        onChange={(e) => /^\d*(\.\d{0,2})?$/.test(e.target.value) && onChange(e.target.value)} />
    </div>
  );
}

/** Underlined tabs for a page section. */
export function Tabs<T extends string>({ value, onChange, tabs }: { value: T; onChange: (v: T) => void; tabs: { value: T; label: string }[] }) {
  return (
    <div role="tablist" className="flex gap-1 border-b border-border">
      {tabs.map((t) => (
        <button key={t.value} role="tab" aria-selected={value === t.value} onClick={() => onChange(t.value)}
          className={cn("-mb-px border-b-2 px-4 py-2.5 text-sm font-medium transition", value === t.value ? "border-brand text-brand" : "border-transparent text-muted hover:text-ink")}>{t.label}</button>
      ))}
    </div>
  );
}

/** Small pill toggle used for filters. */
export function FilterPill({ active, children, ...p }: React.ButtonHTMLAttributes<HTMLButtonElement> & { active?: boolean }) {
  return <button type="button" aria-pressed={active} className={cn("h-8 shrink-0 rounded-full border px-3 text-[13px] font-medium transition", active ? "border-brand bg-brand-soft text-brand" : "border-border bg-bg text-ink hover:bg-surface")} {...p}>{children}</button>;
}

export type Mark = "PRESENT" | "HALF" | "ABSENT";
const MARKS: { v: Mark; label: string; key: string }[] = [{ v: "PRESENT", label: "Present", key: "p" }, { v: "HALF", label: "Half", key: "h" }, { v: "ABSENT", label: "Absent", key: "a" }];

/** Present / Half / Absent. Keyboard: focus the group and press P, H or A. */
export function MarkSegment({ value, onChange, label }: { value: Mark | null; onChange: (v: Mark) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} tabIndex={0} title="Press P, H or A"
      onKeyDown={(e) => { const m = MARKS.find((x) => x.key === e.key.toLowerCase()); if (m) { e.preventDefault(); onChange(m.v); } }}
      className="inline-flex rounded-lg border border-border bg-surface/60 p-0.5 outline-none focus-visible:ring-2 focus-visible:ring-brand/40">
      {MARKS.map((m) => {
        const on = value === m.v;
        return (
          <button key={m.v} type="button" role="radio" aria-checked={on} tabIndex={-1} onClick={() => onChange(m.v)}
            className={cn("h-8 min-w-[4.5rem] rounded-md px-3 text-[13px] font-semibold transition",
              on ? (m.v === "ABSENT" ? "bg-red-50 text-danger shadow-sm" : m.v === "HALF" ? "bg-amber-100 text-warning shadow-sm" : "bg-brand text-brand-ink shadow-sm") : "text-muted hover:text-ink")}>{m.label}</button>
        );
      })}
    </div>
  );
}

/** − 0.5 + stepper for overtime hours. */
export function Stepper({ value, onChange, label }: { value: number; onChange: (v: number) => void; label: string }) {
  return (
    <div className="inline-flex items-center gap-1">
      <button type="button" aria-label={`Less ${label}`} onClick={() => onChange(Math.max(0, value - 0.5))} className="grid size-7 place-items-center rounded-md bg-surface text-sm hover:bg-border/60">−</button>
      <span className="w-8 text-center text-sm font-semibold tabular-nums">{value}</span>
      <button type="button" aria-label={`More ${label}`} onClick={() => onChange(Math.min(24, value + 0.5))} className="grid size-7 place-items-center rounded-md bg-surface text-sm hover:bg-border/60">+</button>
    </div>
  );
}

export const initials = (name: string) => name.split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("") || "?";
export const InitialAvatar = ({ name, muted }: { name: string; muted?: boolean }) => (
  <span className={cn("grid size-9 shrink-0 place-items-center rounded-full text-xs font-semibold", muted ? "bg-surface text-muted" : "bg-brand-soft text-brand")}>{initials(name)}</span>
);
