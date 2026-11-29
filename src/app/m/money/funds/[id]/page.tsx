"use client";
import { use, useState } from "react";
import { Pencil, Printer, Share2, Wallet } from "lucide-react";
import { EditFundSheet } from "@/features/money/mobile/edit-fund-sheet";
import { openEntry } from "@/features/money/entry-store";
import { useFundStatement } from "@/features/money/hooks";
import { fundStatementText, shareText } from "@/features/money/share";
import { fundTypeLabel } from "@/features/money/types";
import { shortDate, dateTime } from "@/shared/dates";
import { AppBar } from "@/ui/mobile/app-bar";
import { Badge, ListSkeleton, Row, Section } from "@/ui/mobile/list";
import { formatINR } from "@/shared/money";
import { Amount } from "@/ui/mobile/money";
import { toast } from "@/ui/mobile/toast";
import { useMe } from "@/shared/use-me";

/** One fund: received / spent / left and every expense paid from it. */
export default function FundPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data: s, isLoading } = useFundStatement(id);
  const [editing, setEditing] = useState(false);
  const { can } = useMe();
  const canSpend = !!s && BigInt(s.remaining) > 0n && can("money:add");
  return (
    <>
      {/* printing the statement hides the app chrome */}
      <style>{`@media print { nav, header, [data-no-print] { display: none !important; } }`}</style>
      <AppBar back title={s ? (s.fund.name ?? s.source.counterpartyName ?? fundTypeLabel(s.fund.type)) : "Fund"} action={s && can("money:add") && <button onClick={() => setEditing(true)} aria-label="Edit fund" className="grid size-11 place-items-center rounded-full text-brand active:bg-surface"><Pencil size={20} /></button>} />
      {isLoading || !s ? <ListSkeleton rows={3} /> : (
        <main className="space-y-5 pb-8">
          <div className="space-y-3 px-5 text-center">
            <p className="text-sm text-muted">Left in this fund</p>
            <Amount paise={s.remaining} className="block text-4xl font-bold" />
            <div className="h-2 overflow-hidden rounded-full bg-surface"><div className="h-full bg-brand" style={{ width: `${Math.min(100, s.spentPct)}%` }} /></div>
            <p className="text-sm text-muted">Received <Amount paise={s.received} /> · Spent <Amount paise={s.spent} /></p>
            {s.fund.contract ? <Badge tone="brand">{s.fund.contract.name}</Badge> : can("money:add") ? <button onClick={() => setEditing(true)} className="text-sm font-semibold text-brand">Tag a contract</button> : null}
          </div>
          <div className="grid grid-cols-3 gap-2 px-4" data-no-print>
            <button disabled={!canSpend || !can("money:add")} onClick={() => openEntry({ fundTxnId: s.source.id })} className="flex h-16 flex-col items-center justify-center gap-1 rounded-xl bg-brand text-sm font-semibold text-brand-ink transition active:scale-[0.97] disabled:opacity-40"><Wallet size={22} />Spend</button>
            <button onClick={async () => { const r = await shareText("Fund statement", fundStatementText(s)); if (r === "copied") toast("Statement copied"); if (r === "failed") toast("Could not share", { tone: "error" }); }} className="flex h-16 flex-col items-center justify-center gap-1 rounded-xl bg-brand-soft text-sm font-semibold text-brand transition active:scale-[0.97]"><Share2 size={22} />Share</button>
            <button onClick={() => window.print()} className="flex h-16 flex-col items-center justify-center gap-1 rounded-xl bg-brand-soft text-sm font-semibold text-brand transition active:scale-[0.97]"><Printer size={22} />Print</button>
          </div>
          {s.untraced.count > 0 && <p className="mx-4 rounded-xl bg-amber-50 px-4 py-3 text-sm text-warning">{s.untraced.count} expense(s) not traced to any fund</p>}
          <Section title="Spent from this fund">
            {s.expenses.length === 0 ? <Row chevron={false} title="Nothing spent yet" /> : s.expenses.map((e) => (
              <Row key={e.id} chevron={false} title={e.counterpartyName ?? e.category?.name ?? "Expense"} subtitle={`${dateTime(e.date, e.createdAt)}${e.category ? ` · ${e.category.name}` : ""}${e.amountFromFund && e.amountFromFund !== e.amount ? ` · part of ${formatINR(e.amount)}` : ""}`} trailing={<Amount paise={e.amountFromFund ?? e.amount} tone="out" className="font-semibold" />} />
            ))}
          </Section>
        </main>
      )}
      {s && <EditFundSheet key={s.fund.id + (s.fund.name ?? "") + (s.fund.contract?.id ?? "")} fundId={s.fund.id} name={s.fund.name} contractId={s.fund.contract?.id ?? null} open={editing} onClose={() => setEditing(false)} />}
    </>
  );
}
