"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { fundTitle } from "@/features/money/desktop/labels";
import { openEntry } from "@/features/money/entry-store";
import { useFunds } from "@/features/money/hooks";
import { fundTypeLabel, type Fund } from "@/features/money/types";
import { shortDate, dateTime } from "@/shared/dates";
import { useMe } from "@/shared/use-me";
import { Amount } from "@/ui/mobile/money";
import { Button } from "@/ui/primitives/button";
import { Tag } from "@/ui/desktop/money-chips";
import { DataTable, PageHeader, Panel } from "@/ui/desktop/page";
import { cn } from "@/ui/cn";

export default function FundsPage() {
  const router = useRouter();
  const [tab, setTab] = useState<"all" | "active" | "finished">("all");
  const { data, isLoading } = useFunds(tab);
  const { can } = useMe();
  const total = data?.reduce((s, f) => s + BigInt(f.remaining), 0n) ?? 0n;
  return (
    <>
      <PageHeader title="Funds" description="Every payment you receive is its own fund. Expenses are taken from funds, so you can always trace the money." />
      <Panel>
        <div className="flex items-center justify-between border-b border-border px-5 py-3">
          <div role="tablist" className="flex rounded-lg bg-surface p-0.5 text-sm font-semibold">
            {(["all", "active", "finished"] as const).map((t) => <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={cn("rounded-md px-4 py-1.5 capitalize", tab === t ? "bg-bg shadow-sm" : "text-muted")}>{t}</button>)}
          </div>
          {tab !== "finished" && data && <p className="text-sm text-muted">{data.length} funds · <Amount paise={total} className="font-semibold text-ink" /> left to spend</p>}
        </div>
        <DataTable<Fund> rows={data} loading={isLoading} empty={tab === "finished" ? "No finished funds yet." : "No funds yet. Every money-in you record becomes one."}
          onRowClick={(f) => router.push(`/money/funds/${f.id}`)}
          columns={[
            { key: "fund", header: "Fund", cell: (f) => <div><p className="font-medium">{fundTitle(f)}</p><p className="text-xs text-muted">{fundTypeLabel(f.type)} · {dateTime(f.txn.date, f.txn.createdAt)} · {f.txn.account.name}</p></div> },
            { key: "contract", header: "Contract", cell: (f) => f.contract ? <Link href={`/money/contracts/${f.contract.id}`} onClick={(e) => e.stopPropagation()} className="font-medium text-brand">{f.contract.name}</Link> : <span className="text-muted">No contract</span> },
            { key: "received", header: "Received", align: "right", cell: (f) => <Amount paise={f.txn.amount} /> },
            { key: "spent", header: "Spent", align: "right", cell: (f) => <Amount paise={f.spent} className="text-muted" /> },
            { key: "bar", header: "Used", className: "w-40", cell: (f) => <div className="flex items-center gap-2"><div className="h-2 flex-1 overflow-hidden rounded-full bg-surface"><div className="h-full rounded-full bg-brand" style={{ width: `${Math.min(100, f.spentPct)}%` }} /></div><span className="w-9 text-right text-xs text-muted">{Math.round(f.spentPct)}%</span></div> },
            { key: "status", header: "Status", cell: (f) => f.finished ? <Tag>Finished</Tag> : <Tag tone="success">Active</Tag> },
            { key: "left", header: "Left", align: "right", cell: (f) => <Amount paise={f.remaining} className="font-semibold" /> },
            { key: "act", header: "", align: "right", cell: (f) => !f.finished && can("money:add") ? <Button size="sm" variant="soft" onClick={(e) => { e.stopPropagation(); openEntry({ fundTxnId: f.txnId }); }}>Spend from this</Button> : null },
          ]} />
      </Panel>
    </>
  );
}
