"use client";
import { addDays, isoDate } from "@/shared/dates";
import { cn } from "@/ui/cn";
import { Chip } from "@/ui/primitives/chip";

/** Today / Yesterday / pick a date. Value is YYYY-MM-DD. */
export function DateChips({ value, onChange, label = "Date" }: { value: string; onChange: (v: string) => void; label?: string }) {
  const today = isoDate();
  const yesterday = addDays(today, -1);
  const other = value !== today && value !== yesterday;
  return (
    <div>
      <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">{label}</p>
      <div className="flex flex-wrap items-center gap-2">
        <Chip active={value === today} onClick={() => onChange(today)}>Today</Chip>
        <Chip active={value === yesterday} onClick={() => onChange(yesterday)}>Yesterday</Chip>
        <label className={cn("relative inline-flex h-10 items-center rounded-full border px-4 text-sm font-medium", other ? "border-brand bg-brand-soft text-brand" : "border-border")}>
          {other ? value : "Other…"}
          <input type="date" max={today} value={value} onChange={(e) => e.target.value && onChange(e.target.value)} className="absolute inset-0 opacity-0" aria-label="Pick a date" />
        </label>
      </div>
    </div>
  );
}
