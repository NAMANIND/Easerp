"use client";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { usePayablesBy } from "@/features/money/desktop/hooks";
import { PayPayableModal } from "@/features/money/desktop/pay-payable-modal";
import { PayablePanel } from "@/features/money/desktop/payable-panel";
import type { Payable } from "@/features/money/types";
import { shortDate } from "@/shared/dates";
import { useMe } from "@/shared/use-me";
import { Amount } from "@/ui/mobile/money";
import { Button } from "@/ui/primitives/button";
import { Tag } from "@/ui/desktop/money-chips";
import { DataTable, PageHeader, Panel } from "@/ui/desktop/page";
import { cn } from "@/ui/cn";

type Tab = "open" | "overdue" | "paid" | "all";

function Payables() {
  const [tab, setTab] = useState<Tab>(useSearchParams().get("filter") === "overdue" ? "overdue" : "open");
  const { data, isLoading } = usePayablesBy(tab === "overdue" ? "open" : tab);
  const { can } = useMe();
  const [open, setOpen] = useState<string | null>(null);
  const [paying, setPaying] = useState<Payable | null>(null);
  const rows = tab === "overdue" ? data?.filter((p) => p.overdue) : data;
  const owed = rows?.reduce((s, p) => s + BigInt(p.remaining), 0n) ?? 0n;
  return (
    <>
      <PageHeader title="To pay" description="Things bought on credit. They affect no balance until you pay them." />
      <Panel>
        <div className="flex items-center justify-between border-b border-border px-5 py-3">
          <div role="tablist" className="flex rounded-lg bg-surface p-0.5 text-sm font-semibold">
            {([["open", "Open"], ["overdue", "Overdue"], ["paid", "Paid"], ["all", "All"]] as const).map(([v, l]) => <button key={v} role="tab" aria-selected={tab === v} onClick={() => setTab(v)} className={cn("rounded-md px-4 py-1.5", tab === v ? "bg-bg shadow-sm" : "text-muted")}>{l}</button>)}
          </div>
          {rows && tab !== "paid" && <p className="text-sm text-muted">{rows.length} purchases · <Amount paise={owed} className="font-semibold text-ink" /> still to pay</p>}
        </div>
        <DataTable<Payable> rows={rows} loading={isLoading} empty="Nothing here." onRowClick={(p) => setOpen(p.id)}
          columns={[
            { key: "party", header: "Bought from", cell: (p) => <div><p className="font-medium">{p.partyName}</p><p className="text-xs text-muted">{p.category?.name ?? "Purchase"}</p></div> },
            { key: "date", header: "Bought on", cell: (p) => <span className="text-muted">{shortDate(p.billDate)} · {p.ageDays}d</span> },
            { key: "due", header: "Due", cell: (p) => p.dueDate ? <span className={p.overdue ? "font-medium text-danger" : "text-muted"}>{shortDate(p.dueDate)}</span> : <span className="text-muted">—</span> },
            { key: "status", header: "Status", cell: (p) => p.status === "PAID" ? <Tag tone="success">Paid</Tag> : p.status === "VOID" ? <Tag tone="danger">Deleted</Tag> : p.overdue ? <Tag tone="danger">Overdue</Tag> : p.status === "PARTIAL" ? <Tag tone="warning">Part paid</Tag> : <Tag>Open</Tag> },
            { key: "amount", header: "Bill", align: "right", cell: (p) => <Amount paise={p.amount} className="text-muted" /> },
            { key: "rem", header: "Still to pay", align: "right", cell: (p) => <Amount paise={p.remaining} className="font-semibold" /> },
            { key: "act", header: "", align: "right", cell: (p) => (p.status === "OPEN" || p.status === "PARTIAL") && can("money:add") ? <Button size="sm" variant="soft" onClick={(e) => { e.stopPropagation(); setPaying(p); }}>Pay</Button> : null },
          ]} />
      </Panel>
      <PayablePanel id={open} onClose={() => setOpen(null)} />
      <PayPayableModal payable={paying} onClose={() => setPaying(null)} />
    </>
  );
}

export default function PayablesPage() { return <Suspense><Payables /></Suspense>; }
