"use client";
import { useState } from "react";
import { monthBounds } from "@/features/money/period";
import { Chip } from "../primitives/chip";
import { DInput } from "./controls";

export type Range = { from: string; to: string };

/** This month / Last month / Custom range picker. Calls onChange with {from,to} (YYYY-MM-DD). */
export function PeriodPicker({ value, onChange, allowAll }: { value: Range | null; onChange: (r: Range | null) => void; allowAll?: boolean }) {
  const [custom, setCustom] = useState(false);
  const this_ = monthBounds(0), last = monthBounds(1);
  const is = (r: Range) => value?.from === r.from && value?.to === r.to;
  return (
    <div className="flex flex-wrap items-center gap-2">
      {allowAll && <Chip active={!value && !custom} onClick={() => { setCustom(false); onChange(null); }}>All time</Chip>}
      <Chip active={!custom && is(this_)} onClick={() => { setCustom(false); onChange(this_); }}>This month</Chip>
      <Chip active={!custom && is(last)} onClick={() => { setCustom(false); onChange(last); }}>Last month</Chip>
      <Chip active={custom} onClick={() => { setCustom(true); if (!value) onChange(this_); }}>Custom</Chip>
      {custom && value && (
        <span className="flex items-center gap-2">
          <DInput type="date" className="w-40" value={value.from} max={value.to} onChange={(e) => e.target.value && onChange({ ...value, from: e.target.value })} aria-label="From date" />
          <span className="text-muted">to</span>
          <DInput type="date" className="w-40" value={value.to} min={value.from} onChange={(e) => e.target.value && onChange({ ...value, to: e.target.value })} aria-label="To date" />
        </span>
      )}
    </div>
  );
}
