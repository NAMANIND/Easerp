"use client";
import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { useTxns } from "@/features/money/hooks";
import type { Txn } from "@/features/money/types";
import { dayLabel } from "@/shared/dates";
import { AppBar } from "@/ui/mobile/app-bar";
import { Badge, EmptyState, ListSkeleton, Row } from "@/ui/mobile/list";
import { Amount } from "@/ui/mobile/money";
import { Chip } from "@/ui/primitives/chip";
import { TxnSheet } from "@/features/money/mobile/txn-sheet";

const FILTERS = [["", "All"], ["IN", "In"], ["OUT", "Out"], ["untraced", "Not traced"]] as const;

export default function TxnsPage() {
  const [q, setQ] = useState("");
  const [f, setF] = useState<string>("");
  const [open, setOpen] = useState<Txn | null>(null);
  const { data, isLoading } = useTxns({ q, ...(f === "untraced" ? { chip: "untraced" } : f ? { direction: f } : {}) });
  const groups = useMemo(() => {
    const m = new Map<string, Txn[]>();
    for (const t of data ?? []) m.set(t.date.slice(0, 10), [...(m.get(t.date.slice(0, 10)) ?? []), t]);
    return [...m.entries()];
  }, [data]);

  return (
    <>
      <AppBar back title="Transactions" />
      <main className="space-y-4">
        <div className="relative mx-4">
          <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search paid to / note" className="h-11 w-full rounded-xl bg-surface pl-11 pr-4 outline-none focus:ring-2 focus:ring-brand/30" />
        </div>
        <div className="no-scrollbar flex gap-2 overflow-x-auto px-4">{FILTERS.map(([v, l]) => <Chip key={v} active={f === v} onClick={() => setF(v)}>{l}</Chip>)}</div>
        {isLoading ? <ListSkeleton /> : groups.length === 0 ? <EmptyState title="No transactions" hint="Use New entry to add the first one." /> : groups.map(([day, rows]) => (
          <section key={day} className="space-y-1.5">
            <h2 className="px-5 text-xs font-semibold uppercase tracking-wide text-muted">{dayLabel(day)}</h2>
            <div className="mx-4 divide-y divide-border overflow-hidden rounded-card border border-border">
              {rows.map((t) => (
                <Row key={t.id} chevron={false} onClick={() => setOpen(t)}
                  title={<span className={t.voidedAt ? "text-muted line-through" : ""}>{t.counterpartyName ?? t.category?.name ?? (t.direction === "IN" ? "Money in" : t.direction === "OUT" ? "Money out" : "Transfer")}</span>}
                  subtitle={[t.category?.name, t.account.name].filter(Boolean).join(" · ")}
                  trailing={<div className={t.voidedAt ? "opacity-40" : ""}><Amount paise={t.amount} tone={t.direction === "IN" ? "in" : t.direction === "OUT" ? "out" : "none"} className="font-semibold" />
                    {t.direction === "OUT" && t.derived.tracedStatus === "NOT_TRACED" && !t.voidedAt && <div><Badge tone="warning">Not traced</Badge></div>}</div>} />
              ))}
            </div>
          </section>
        ))}
      </main>
      <TxnSheet txn={open} onClose={() => setOpen(null)} />
    </>
  );
}
