"use client";
import { useRef } from "react";
import { CalendarDays } from "lucide-react";
import { cn } from "../cn";

type NativeProps = Omit<React.InputHTMLAttributes<HTMLInputElement>, "type" | "size">;

const open = (el: HTMLInputElement | null) => {
  try { el?.showPicker?.(); } catch { /* picker already open or not allowed: the native control still works */ }
};

/**
 * Date (or month) field with a visible calendar icon. Tapping anywhere on it opens the browser's calendar,
 * so people can pick any day or month, not just Today/Yesterday.
 */
export function DateInput({ type = "date", size = "lg", className, wrapperClassName, ...props }: NativeProps & { type?: "date" | "month"; size?: "md" | "lg"; wrapperClassName?: string }) {
  const ref = useRef<HTMLInputElement>(null);
  const layout = (className ?? "").split(/\s+/).filter((c) => /^(w-|min-w-|max-w-|flex|basis-|grow|shrink|col-|self-|m[trblxy]?-)/.test(c));
  const rest = (className ?? "").split(/\s+/).filter((c) => c && !layout.includes(c));
  return (
    <span className={cn("relative block", layout.length ? layout.join(" ") : "w-full", wrapperClassName)}>
      <input
        ref={ref}
        type={type}
        onClick={() => open(ref.current)}
        className={cn(
          "date-input w-full cursor-pointer border border-border bg-bg text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/20 disabled:bg-surface disabled:text-muted",
          size === "lg" ? "h-12 rounded-xl pl-4 pr-11 text-base" : "h-10 rounded-lg pl-3 pr-9 text-sm",
          rest.join(" "),
        )}
        {...props}
      />
      <CalendarDays aria-hidden size={size === "lg" ? 20 : 16} className={cn("pointer-events-none absolute top-1/2 -translate-y-1/2 text-muted", size === "lg" ? "right-4" : "right-3")} />
    </span>
  );
}

/** Icon-only button that opens the calendar. For screens that move by arrows (previous day / next day, month arrows). */
export function DatePickButton({ value, onChange, type = "date", min, max, label = "Pick a date", className }: {
  value: string; onChange: (v: string) => void; type?: "date" | "month"; min?: string; max?: string; label?: string; className?: string;
}) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <span className={cn("relative inline-grid size-11 place-items-center rounded-full text-ink hover:bg-surface active:bg-surface", className)}>
      <button type="button" aria-label={label} title={label} onClick={() => open(ref.current)} className="absolute inset-0 grid place-items-center rounded-full">
        <CalendarDays size={20} />
      </button>
      {/* The real input is invisible; the button opens its picker. */}
      <input ref={ref} type={type} value={value} min={min} max={max} aria-hidden tabIndex={-1}
        onChange={(e) => e.target.value && onChange(e.target.value)} className="pointer-events-none absolute inset-0 opacity-0" />
    </span>
  );
}

/** From / To pair for a custom period. */
export function DateRange({ from, to, onChange, max, size = "lg" }: { from: string; to: string; onChange: (r: { from: string; to: string }) => void; max?: string; size?: "md" | "lg" }) {
  return (
    <div className="grid grid-cols-2 gap-3">
      <label className="space-y-1 text-sm text-muted">From<DateInput size={size} value={from} max={to || max} onChange={(e) => e.target.value && onChange({ from: e.target.value, to })} /></label>
      <label className="space-y-1 text-sm text-muted">To<DateInput size={size} value={to} min={from} max={max} onChange={(e) => e.target.value && onChange({ from, to: e.target.value })} /></label>
    </div>
  );
}
