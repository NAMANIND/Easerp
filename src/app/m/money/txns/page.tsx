"use client";
import { Suspense, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Search, SlidersHorizontal } from "lucide-react";
import { CsvButton } from "@/features/export/csv-button";
import { txnsToCsv } from "@/features/money/desktop/csv";
import { fetchAllTxns } from "@/features/money/desktop/hooks";
import { useTxns } from "@/features/money/hooks";
import { countFilters, TxnFilterSheet } from "@/features/money/mobile/txn-filter-sheet";
import { TxnSheet } from "@/features/money/mobile/txn-sheet";
import type { Txn, TxnFilters } from "@/features/money/types";
import { dayLabel, timeNote } from "@/shared/dates";
import { AppBar } from "@/ui/mobile/app-bar";
import { Badge, EmptyState, ListSkeleton, Row } from "@/ui/mobile/list";
import { Amount } from "@/ui/mobile/money";
import { Chip } from "@/ui/primitives/chip";

const FILTERS = [["", "All"], ["IN", "In"], ["OUT", "Out"], ["untraced", "Not traced"]] as const;

function Txns() {
  const params = useSearchParams();
  const [q, setQ] = useState(params.get("q") ?? "");
  const [f, setF] = useState<string>(params.get("chip") === "untraced" ? "untraced" : "");
  const [extra, setExtra] = useState<TxnFilters>({});
  const [filtering, setFiltering] = useState(false);
  const [open, setOpen] = useState<Txn | null>(null);
  const { data, isLoading } = useTxns({ q, ...extra, ...(f === "untraced" ? { chip: "untraced" } : f ? { direction: f } : {}) });
  const active = countFilters(extra);
  const groups = useMemo(() => {
    const m = new Map<string, Txn[]>();
    for (const t of data ?? []) m.set(t.date.slice(0, 10), [...(m.get(t.date.slice(0, 10)) ?? []), t]);
    return [...m.entries()];
  }, [data]);

  return (
    <>
      <AppBar back title="Transactions" action={<div className="flex">
        <CsvButton filename={`transactions-${new Date().toISOString().slice(0, 10)}.csv`} load={async () => { const all = await fetchAllTxns({ q, ...extra, ...(f === "untraced" ? { chip: "untraced" } : f ? { direction: f } : {}) }); return { text: txnsToCsv(all), count: all.length }; }} />
        <button onClick={() => setFiltering(true)} aria-label="Filter" className="relative grid size-11 place-items-center rounded-full text-brand active:bg-surface">
          <SlidersHorizontal size={22} />
          {active > 0 && <span className="absolute right-1 top-1 grid size-4 place-items-center rounded-full bg-brand text-[10px] font-bold text-brand-ink">{active}</span>}
        </button></div>
      } />
      <main className="space-y-4">
        <div className="relative mx-4">
          <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search paid to / note" className="h-11 w-full rounded-xl bg-surface pl-11 pr-4 outline-none focus:ring-2 focus:ring-brand/30" />
        </div>
        <div className="no-scrollbar flex gap-2 overflow-x-auto px-4">{FILTERS.map(([v, l]) => <Chip key={v} active={f === v} onClick={() => setF(v)}>{l}</Chip>)}</div>
        {isLoading ? <ListSkeleton /> : groups.length === 0 ? <EmptyState title="No transactions" hint={active || q || f ? "Nothing matches these filters." : "Use New entry to add the first one."} /> : groups.map(([day, rows]) => (
          <section key={day} className="space-y-1.5">
            <h2 className="px-5 text-xs font-semibold uppercase tracking-wide text-muted">{dayLabel(day)}</h2>
            <div className="mx-4 divide-y divide-border overflow-hidden rounded-card border border-border">
              {rows.map((t) => (
                <Row key={t.id} chevron={false} onClick={() => setOpen(t)}
                  title={<span className={t.voidedAt ? "text-muted line-through" : ""}>{t.counterpartyName ?? t.category?.name ?? (t.direction === "IN" ? "Money in" : t.direction === "OUT" ? "Money out" : "Transfer")}</span>}
                  subtitle={[timeNote(t.date, t.createdAt), t.category?.name, t.account.name].filter(Boolean).join(" · ")}
                  trailing={<div className={t.voidedAt ? "opacity-40" : ""}><Amount paise={t.amount} tone={t.direction === "IN" ? "in" : t.direction === "OUT" ? "out" : "none"} className="font-semibold" />
                    {t.direction === "OUT" && t.derived?.tracedStatus === "NOT_TRACED" && !t.voidedAt && <div><Badge tone="warning">Not traced</Badge></div>}</div>} />
              ))}
            </div>
          </section>
        ))}
      </main>
      <TxnFilterSheet open={filtering} value={extra} onChange={setExtra} onClose={() => setFiltering(false)} />
      <TxnSheet txn={open} onClose={() => setOpen(null)} />
    </>
  );
}

export default function TxnsPage() { return <Suspense><Txns /></Suspense>; }
