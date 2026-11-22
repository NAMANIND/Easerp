"use client";
import { use, useState } from "react";
import { Pencil } from "lucide-react";
import { EditFundSheet } from "@/features/money/mobile/edit-fund-sheet";
import { useFundStatement } from "@/features/money/hooks";
import { fundTypeLabel } from "@/features/money/types";
import { shortDate } from "@/shared/dates";
import { AppBar } from "@/ui/mobile/app-bar";
import { Badge, ListSkeleton, Row, Section } from "@/ui/mobile/list";
import { Amount } from "@/ui/mobile/money";

/** One fund: received / spent / left and every expense paid from it. */
export default function FundPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data: s, isLoading } = useFundStatement(id);
  const [editing, setEditing] = useState(false);
  return (
    <>
      <AppBar back title={s ? (s.fund.name ?? s.source.counterpartyName ?? fundTypeLabel(s.fund.type)) : "Fund"} action={s && <button onClick={() => setEditing(true)} aria-label="Edit fund" className="grid size-11 place-items-center rounded-full text-brand active:bg-surface"><Pencil size={20} /></button>} />
      {isLoading || !s ? <ListSkeleton rows={3} /> : (
        <main className="space-y-5 pb-8">
          <div className="space-y-3 px-5 text-center">
            <p className="text-sm text-muted">Left in this fund</p>
            <Amount paise={s.remaining} className="block text-4xl font-bold" />
            <div className="h-2 overflow-hidden rounded-full bg-surface"><div className="h-full bg-brand" style={{ width: `${Math.min(100, s.spentPct)}%` }} /></div>
            <p className="text-sm text-muted">Received <Amount paise={s.received} /> · Spent <Amount paise={s.spent} /></p>
            {s.fund.contract ? <Badge tone="brand">{s.fund.contract.name}</Badge> : <button onClick={() => setEditing(true)} className="text-sm font-semibold text-brand">Tag a contract</button>}
          </div>
          {s.untraced.count > 0 && <p className="mx-4 rounded-xl bg-amber-50 px-4 py-3 text-sm text-warning">{s.untraced.count} expense(s) not traced to any fund</p>}
          <Section title="Spent from this fund">
            {s.expenses.length === 0 ? <Row chevron={false} title="Nothing spent yet" /> : s.expenses.map((e) => (
              <Row key={e.id} chevron={false} title={e.counterpartyName ?? e.category?.name ?? "Expense"} subtitle={`${shortDate(e.date)}${e.category ? ` · ${e.category.name}` : ""}`} trailing={<Amount paise={e.amount} tone="out" className="font-semibold" />} />
            ))}
          </Section>
        </main>
      )}
      {s && <EditFundSheet key={s.fund.id + (s.fund.name ?? "") + (s.fund.contract?.id ?? "")} fundId={s.fund.id} name={s.fund.name} contractId={s.fund.contract?.id ?? null} open={editing} onClose={() => setEditing(false)} />}
    </>
  );
}
