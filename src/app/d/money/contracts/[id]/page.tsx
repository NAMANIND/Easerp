"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { use, useState } from "react";
import { ChevronLeft, Pencil } from "lucide-react";
import { ContractModal } from "@/features/money/desktop/contract-modal";
import { openEntry } from "@/features/money/entry-store";
import { useContract, useMoneyMutation } from "@/features/money/hooks";
import { fundTypeLabel } from "@/features/money/types";
import { api, ApiError } from "@/shared/api-client";
import { shortDate, dateTime } from "@/shared/dates";
import { useMe } from "@/shared/use-me";
import { Amount } from "@/ui/mobile/money";
import { toast } from "@/ui/mobile/toast";
import { Button } from "@/ui/primitives/button";
import { Tag } from "@/ui/desktop/money-chips";
import { DataTable, PageHeader, Panel, StatCard } from "@/ui/desktop/page";

export default function ContractPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const { data: d, isLoading } = useContract(id);
  const { can } = useMe();
  const [renaming, setRenaming] = useState(false);
  const status = useMoneyMutation((next: "ACTIVE" | "CLOSED") => api.patch(`/api/v1/contracts/${id}`, { status: next }));
  const closed = d?.contract.status === "CLOSED";
  const spendFund = d?.funds.find((f) => !f.voided && !f.finished);
  const maxCat = Math.max(1, ...(d?.spentByCategory.map((c) => Number(c.spent)) ?? [1]));
  return (
    <>
      <Link href="/money/contracts" className="mb-3 inline-flex items-center gap-1 text-sm text-muted hover:text-ink"><ChevronLeft size={16} />Contracts</Link>
      <PageHeader title={d?.contract.name ?? "Contract"} description={d ? [d.contract.customer?.name, d.contract.site?.name].filter(Boolean).join(" · ") || undefined : undefined}
        actions={d && can("money:add") && <>
          {!closed && spendFund && can("money:add") && <Button size="sm" onClick={() => openEntry({ fundTxnId: spendFund.txnId })}>Spend from this contract</Button>}
          {can("money:add") && <Button size="sm" variant="outline" onClick={() => setRenaming(true)}><Pencil size={14} />Rename</Button>}
          <Button size="sm" variant="outline" disabled={status.isPending} onClick={() => status.mutate(closed ? "ACTIVE" : "CLOSED", { onSuccess: () => toast(closed ? "Reopened" : "Closed"), onError: (e) => toast(e instanceof ApiError ? e.message : "Failed", { tone: "error" }) })}>{closed ? "Reopen" : "Close contract"}</Button>
        </>} />
      {closed && <div className="mb-4"><Tag>Closed</Tag></div>}
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Received" loading={isLoading} value={d && <Amount paise={d.received} />} />
        <StatCard label="Spent" loading={isLoading} value={d && <Amount paise={d.spent} />} />
        <StatCard label="Left" loading={isLoading} value={d && <Amount paise={d.left} />} />
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Panel title="Spent by category">
          <div className="space-y-4 p-5">
            {d?.spentByCategory.map((c) => (
              <div key={c.categoryId ?? c.name}><div className="mb-1 flex justify-between text-sm"><span>{c.name}</span><Amount paise={c.spent} className="font-medium" /></div><div className="h-2 overflow-hidden rounded-full bg-surface"><div className="h-full rounded-full bg-brand" style={{ width: `${(Number(c.spent) / maxCat) * 100}%` }} /></div></div>
            ))}
            {d && d.spentByCategory.length === 0 && <p className="text-sm text-muted">Nothing spent yet.</p>}
          </div>
        </Panel>
        <Panel title="Funds in this contract" className="lg:col-span-2">
          <DataTable rows={d?.funds.filter((f) => !f.voided)} loading={isLoading} empty="No funds tagged to this contract yet."
            onRowClick={(f) => router.push(`/money/funds/${f.id}`)}
            columns={[
              { key: "n", header: "Fund", cell: (f) => <div><p className="font-medium">{f.name ?? fundTypeLabel(f.type)}</p><p className="text-xs text-muted">{fundTypeLabel(f.type)} · {shortDate(f.date)}</p></div> },
              { key: "a", header: "Received", align: "right", cell: (f) => <Amount paise={f.amount} /> },
              { key: "s", header: "Spent", align: "right", cell: (f) => <Amount paise={f.spent} className="text-muted" /> },
              { key: "l", header: "Left", align: "right", cell: (f) => f.finished ? <Tag>Finished</Tag> : <Amount paise={f.remaining} className="font-semibold" /> },
            ]} />
        </Panel>
      </div>
      <Panel title="Expenses taken from this contract" className="mt-6">
        <DataTable rows={d?.expenses.map((e) => ({ ...e, id: e.linkId }))} loading={isLoading} empty="No expenses yet."
          columns={[
            { key: "d", header: "Date", cell: (e) => <span className="text-muted">{dateTime(e.date, e.createdAt)}</span> },
            { key: "w", header: "Spent on", cell: (e) => <div><p className="font-medium">{e.counterpartyName ?? e.category?.name ?? "Expense"}</p><p className="text-xs text-muted">{[e.counterpartyName ? e.category?.name : null, e.note].filter(Boolean).join(" · ")}</p></div> },
            { key: "a", header: "From fund", align: "right", cell: (e) => <Amount paise={e.amountFromFund ?? e.amount} tone="out" className="font-semibold" /> },
          ]} />
      </Panel>
      {d && renaming && <ContractModal open onClose={() => setRenaming(false)} contract={{ id: d.contract.id, name: d.contract.name }} />}
    </>
  );
}
