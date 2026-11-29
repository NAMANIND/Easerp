"use client";
import Link from "next/link";
import { use, useState } from "react";
import { ChevronLeft, Pencil, Printer, Share2 } from "lucide-react";
import { FundEditModal } from "@/features/money/desktop/fund-edit-modal";
import { openEntry } from "@/features/money/entry-store";
import { useFundStatement } from "@/features/money/hooks";
import { fundStatementText, shareText } from "@/features/money/share";
import { fundTypeLabel } from "@/features/money/types";
import { shortDate, dateTime } from "@/shared/dates";
import { useMe } from "@/shared/use-me";
import { formatINR } from "@/shared/money";
import { Amount } from "@/ui/mobile/money";
import { toast } from "@/ui/mobile/toast";
import { Button } from "@/ui/primitives/button";
import { Tag } from "@/ui/desktop/money-chips";
import { PrintStyles } from "@/ui/desktop/money-print";
import { DataTable, PageHeader, Panel, StatCard } from "@/ui/desktop/page";

export default function FundPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data: s, isLoading } = useFundStatement(id);
  const { can } = useMe();
  const [editing, setEditing] = useState(false);
  const title = s ? (s.fund.name ?? s.source.counterpartyName ?? fundTypeLabel(s.fund.type)) : "Fund";
  const finished = s ? BigInt(s.remaining) <= 0n : false;
  return (
    <>
      <PrintStyles />
      <Link href="/money/funds" className="no-print mb-3 inline-flex items-center gap-1 text-sm text-muted hover:text-ink"><ChevronLeft size={16} />Funds</Link>
      <PageHeader title={title} description={s ? `${fundTypeLabel(s.fund.type)} · received ${dateTime(s.source.date, s.source.createdAt)}${s.source.counterpartyName ? ` from ${s.source.counterpartyName}` : ""} · ${s.source.account.name}` : undefined}
        actions={s && <div className="no-print flex gap-2">
          {can("money:add") && !finished && <Button size="sm" onClick={() => openEntry({ fundTxnId: s.source.id })}>Spend from this fund</Button>}
          {can("money:add") && <Button size="sm" variant="outline" onClick={() => setEditing(true)}><Pencil size={14} />Edit</Button>}
          <Button size="sm" variant="outline" onClick={async () => { const r = await shareText(title, fundStatementText(s)); toast(r === "copied" ? "Summary copied" : r === "shared" ? "Shared" : "Could not copy", r === "failed" ? { tone: "error" } : {}); }}><Share2 size={14} />Share</Button>
          <Button size="sm" variant="outline" onClick={() => window.print()}><Printer size={14} />Print</Button>
        </div>} />
      {s && (
        <div className="mb-6 flex flex-wrap items-center gap-3 text-sm">
          {s.fund.contract ? <Link href={`/money/contracts/${s.fund.contract.id}`}><Tag tone="brand">{s.fund.contract.name}</Tag></Link> : <Tag>No contract</Tag>}
          {finished && <Tag>Finished</Tag>}
        </div>
      )}
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Received" loading={isLoading} value={s && <Amount paise={s.received} />} />
        <StatCard label="Spent" loading={isLoading} value={s && <Amount paise={s.spent} />} hint={s ? `${Math.round(s.spentPct)}% used` : undefined} />
        <StatCard label="Left" loading={isLoading} value={s && <Amount paise={s.remaining} />} />
      </div>
      {s && <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-surface"><div className="h-full rounded-full bg-brand" style={{ width: `${Math.min(100, s.spentPct)}%` }} /></div>}
      {s && s.untraced.count > 0 && <p className="mt-4 rounded-lg bg-amber-50 px-4 py-3 text-sm text-warning">{s.untraced.count} expense{s.untraced.count === 1 ? "" : "s"} (<Amount paise={s.untraced.amount} />) are not traced to any fund. Link them from Transactions.</p>}
      <Panel title="Where this fund was spent" className="mt-6">
        <DataTable rows={s?.expenses} loading={isLoading} empty="Nothing has been spent from this fund yet."
          columns={[
            { key: "date", header: "Date", cell: (e) => <span className="text-muted">{dateTime(e.date, e.createdAt)}</span> },
            { key: "what", header: "Spent on", cell: (e) => <div><p className="font-medium">{e.counterpartyName ?? e.category?.name ?? "Expense"}</p><p className="text-xs text-muted">{[e.counterpartyName ? e.category?.name : null, e.amountFromFund && e.amountFromFund !== e.amount ? `part of ${formatINR(e.amount)}` : null, e.note].filter(Boolean).join(" · ")}</p></div> },
            { key: "amt", header: "From this fund", align: "right", cell: (e) => <Amount paise={e.amountFromFund ?? e.amount} tone="out" className="font-semibold" /> },
          ]} />
      </Panel>
      {s && <FundEditModal key={`${s.fund.name}-${s.fund.contract?.id}`} open={editing} onClose={() => setEditing(false)} fundId={s.fund.id} name={s.fund.name} contractId={s.fund.contract?.id ?? null} />}
    </>
  );
}
