"use client";
import { cn } from "../cn";

/** iOS-style segmented control. */
export function Segmented<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { value: T; label: string }[] }) {
  return (
    <div role="tablist" className="app-chrome mx-4 grid rounded-xl bg-surface p-1" style={{ gridTemplateColumns: `repeat(${options.length}, 1fr)` }}>
      {options.map((o) => (
        <button key={o.value} role="tab" aria-selected={value === o.value} onClick={() => onChange(o.value)}
          className={cn("h-9 rounded-lg text-sm font-semibold transition", value === o.value ? "bg-bg shadow-sm" : "text-muted")}>
          {o.label}
        </button>
      ))}
    </div>
  );
}
