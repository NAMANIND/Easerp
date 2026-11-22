"use client";
import { useAccounts, useCategories } from "../hooks";
import { monthBounds, monthLabel, monthRangeOf } from "../period";
import type { TxnFilters } from "../types";
import { useSites } from "@/features/payroll/hooks";
import { cn } from "@/ui/cn";
import { Button } from "@/ui/primitives/button";
import { Chip } from "@/ui/primitives/chip";
import { Sheet } from "@/ui/primitives/sheet";

/** Which part of the filters is a "month"? Recognise the standard ones so the right chip lights up. */
export function periodKey(f: TxnFilters): "all" | "this" | "last" | "other" {
  if (!f.from && !f.to) return "all";
  const t = monthBounds(0), l = monthBounds(1);
  if (f.from === t.from && f.to === t.to) return "this";
  if (f.from === l.from && f.to === l.to) return "last";
  return "other";
}

export const countFilters = (f: TxnFilters) => [f.from || f.to, f.categoryId, f.accountId, f.siteId].filter(Boolean).length;

const Label = ({ children }: { children: React.ReactNode }) => <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">{children}</p>;

/** Month, category, account and site filters for the transactions list. */
export function TxnFilterSheet({ open, value, onChange, onClose }: { open: boolean; value: TxnFilters; onChange: (f: TxnFilters) => void; onClose: () => void }) {
  const { data: categories } = useCategories();
  const { data: accounts } = useAccounts();
  const { data: sites } = useSites();
  const p = periodKey(value);
  const set = (patch: Partial<TxnFilters>) => onChange({ ...value, ...patch });
  const toggle = <K extends "categoryId" | "accountId" | "siteId">(k: K, id: string) => set({ [k]: value[k] === id ? undefined : id } as Partial<TxnFilters>);
  const ym = value.from ? value.from.slice(0, 7) : "";

  return (
    <Sheet open={open} onClose={onClose} title="Filter">
      <div className="space-y-6">
        <div>
          <Label>Month</Label>
          <div className="flex flex-wrap items-center gap-2">
            <Chip active={p === "all"} onClick={() => set({ from: undefined, to: undefined })}>All time</Chip>
            <Chip active={p === "this"} onClick={() => set(monthBounds(0))}>This month</Chip>
            <Chip active={p === "last"} onClick={() => set(monthBounds(1))}>Last month</Chip>
            <label className={cn("relative inline-flex h-10 items-center rounded-full border px-4 text-sm font-medium", p === "other" ? "border-brand bg-brand-soft text-brand" : "border-border")}>
              {p === "other" && ym ? monthLabel(ym) : "Pick month…"}
              <input type="month" value={ym} max={monthBounds(0).from.slice(0, 7)} onChange={(e) => e.target.value && set(monthRangeOf(e.target.value))} className="absolute inset-0 opacity-0" aria-label="Pick a month" />
            </label>
          </div>
        </div>
        <div><Label>Category</Label><div className="flex flex-wrap gap-2">{categories?.map((c) => <Chip key={c.id} active={value.categoryId === c.id} onClick={() => toggle("categoryId", c.id)}>{c.name}</Chip>)}</div></div>
        <div><Label>Account</Label><div className="flex flex-wrap gap-2">{accounts?.map((a) => <Chip key={a.id} active={value.accountId === a.id} onClick={() => toggle("accountId", a.id)}>{a.name}</Chip>)}</div></div>
        {sites && sites.length > 0 && <div><Label>Site</Label><div className="flex flex-wrap gap-2">{sites.map((s) => <Chip key={s.id} active={value.siteId === s.id} onClick={() => toggle("siteId", s.id)}>{s.name}</Chip>)}</div></div>}
        <div className="grid grid-cols-2 gap-3">
          <Button variant="outline" size="lg" onClick={() => onChange({ direction: value.direction, chip: value.chip, q: value.q })}>Clear</Button>
          <Button size="lg" onClick={onClose}>Done</Button>
        </div>
      </div>
    </Sheet>
  );
}
