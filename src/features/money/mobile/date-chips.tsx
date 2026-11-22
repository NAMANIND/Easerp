"use client";
import { addDays, isoDate } from "@/shared/dates";
import { Chip } from "@/ui/primitives/chip";
import { DateChip } from "@/ui/primitives/date-chip";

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
        <DateChip value={value} onChange={onChange} active={other} placeholder="Pick date" max={today} display={new Date(value + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })} />
      </div>
    </div>
  );
}
