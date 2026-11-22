"use client";
import { useRef } from "react";
import { CalendarDays } from "lucide-react";
import { cn } from "../cn";

/** A pill that shows the picked date (or a prompt) with a calendar icon, and opens the calendar when tapped. */
export function DateChip({ value, onChange, active, placeholder = "Pick a date", type = "date", min, max, display }: {
  value: string; onChange: (v: string) => void; active?: boolean; placeholder?: string; type?: "date" | "month"; min?: string; max?: string; display?: string;
}) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <label className={cn("relative inline-flex h-10 cursor-pointer items-center gap-2 rounded-full border px-4 text-sm font-medium transition", active ? "border-brand bg-brand-soft text-brand" : "border-border bg-bg text-ink")}>
      <CalendarDays size={16} aria-hidden className={active ? "text-brand" : "text-muted"} />
      {active ? (display ?? value) : placeholder}
      <input ref={ref} type={type} min={min} max={max} value={value} aria-label={placeholder}
        onClick={() => { try { ref.current?.showPicker?.(); } catch { /* native control still works */ } }}
        onChange={(e) => e.target.value && onChange(e.target.value)} className="date-input absolute inset-0 w-full cursor-pointer opacity-0" />
    </label>
  );
}
