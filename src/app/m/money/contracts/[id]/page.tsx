"use client";
import { use, useState } from "react";
import { Pencil } from "lucide-react";
import { ContractSheet } from "@/features/money/mobile/contract-sheet";
import { openEntry } from "@/features/money/entry-store";
import { useContract, useMoneyMutation } from "@/features/money/hooks";
import { fundTypeLabel } from "@/features/money/types";
import { api, ApiError } from "@/shared/api-client";
import { shortDate, dateTime } from "@/shared/dates";
import { useMe } from "@/shared/use-me";
import { AppBar } from "@/ui/mobile/app-bar";
import { Badge, ListSkeleton, Row, Section } from "@/ui/mobile/list";
import { Amount } from "@/ui/mobile/money";
import { toast } from "@/ui/mobile/toast";
import { Button } from "@/ui/primitives/button";

/** One contract: every fund, what it was spent on, and every expense taken from it. */
export default function ContractPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data: d, isLoading } = useContract(id);
  const { can } = useMe();
  const [renaming, setRenaming] = useState(false);
  const status = useMoneyMutation((next: "ACTIVE" | "CLOSED") => api.patch(`/api/v1/contracts/${id}`, { status: next }));
  const pct = d && BigInt(d.received) > 0n ? Math.min(100, Number((BigInt(d.spent) * 10000n) / BigInt(d.received)) / 100) : 0;
  const closed = d?.contract.status === "CLOSED";

  return (
    <>
      <AppBar back title={d?.contract.name ?? "Contract"} action={d && can("money:add") && <button onClick={() => setRenaming(true)} aria-label="Rename contract" className="grid size-11 place-items-center rounded-full text-brand active:bg-surface"><Pencil size={20} /></button>} />
      {isLoading || !d ? <ListSkeleton rows={3} /> : (
        <main className="space-y-5 pb-8">
          <div className="space-y-3 px-5 text-center">
            <p className="text-sm text-muted">Left across all funds</p>
            <Amount paise={d.left} className="block text-4xl font-bold" />
            <div className="h-2 overflow-hidden rounded-full bg-surface"><div className="h-full bg-brand" style={{ width: `${pct}%` }} /></div>
            <p className="text-sm text-muted">Received <Amount paise={d.received} /> · Spent <Amount paise={d.spent} /></p>
            <div className="flex flex-wrap justify-center gap-2">
              {closed && <Badge>Closed</Badge>}
              {d.contract.customer && <Badge tone="brand">{d.contract.customer.name}</Badge>}
              {d.contract.site && <Badge>{d.contract.site.name}</Badge>}
            </div>
          </div>

          <Section title={`Funds (${d.funds.length})`}>
            {d.funds.length === 0 ? <Row chevron={false} title="No funds yet" subtitle="Tag a payment received to this contract" /> : d.funds.map((f) => (
              <Row key={f.id} href={`/money/funds/${f.id}`} title={<span className={f.voided ? "text-muted line-through" : ""}>{f.name ?? fundTypeLabel(f.type)}</span>}
                subtitle={<>{shortDate(f.date)} · received <Amount paise={f.amount} /></>}
                trailing={<div><Amount paise={f.remaining} className="font-semibold" /><p className="text-xs text-muted">{f.finished ? "finished" : "left"}</p></div>} />
            ))}
          </Section>

          {d.funds.some((f) => !f.voided && !f.finished) && can("money:add") && !closed && (
            <div className="px-4"><Button full variant="soft" onClick={() => openEntry({ fundTxnId: d.funds.find((f) => !f.voided && !f.finished)!.txnId })}>Spend from this contract</Button></div>
          )}

          {d.spentByCategory.length > 0 && (
            <Section title="Spent on">
              {d.spentByCategory.map((c) => {
                const share = BigInt(d.spent) > 0n ? Number((BigInt(c.spent) * 100n) / BigInt(d.spent)) : 0;
                return (
                  <div key={c.name} className="px-4 py-3">
                    <div className="flex items-center justify-between"><span className="font-medium">{c.name}</span><Amount paise={c.spent} className="font-semibold" /></div>
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface"><div className="h-full bg-brand" style={{ width: `${share}%` }} /></div>
                  </div>
                );
              })}
            </Section>
          )}

          <Section title="Expenses taken from it">
            {d.expenses.length === 0 ? <Row chevron={false} title="Nothing spent yet" /> : d.expenses.map((e) => (
              <Row key={e.linkId} chevron={false} title={e.counterpartyName ?? e.category?.name ?? "Expense"} subtitle={`${dateTime(e.date, e.createdAt)}${e.category ? ` · ${e.category.name}` : ""}`} trailing={<Amount paise={e.amountFromFund ?? e.amount} tone="out" className="font-semibold" />} />
            ))}
          </Section>

          {can("money:add") && (
            <div className="px-4"><Button full variant="outline" disabled={status.isPending}
              onClick={() => status.mutate(closed ? "ACTIVE" : "CLOSED", { onSuccess: () => toast(closed ? "Contract reopened" : "Contract closed"), onError: (e) => toast(e instanceof ApiError ? e.message : "Failed", { tone: "error" }) })}>
              {closed ? "Reopen contract" : "Close contract"}
            </Button></div>
          )}
        </main>
      )}
      {d && <ContractSheet key={d.contract.name} contract={{ id, name: d.contract.name }} open={renaming} onClose={() => setRenaming(false)} />}
    </>
  );
}
