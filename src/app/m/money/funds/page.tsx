"use client";
import { useState } from "react";
import { openEntry } from "@/features/money/entry-store";
import { useFunds } from "@/features/money/hooks";
import { fundTypeLabel } from "@/features/money/types";
import { shortDate, dateTime } from "@/shared/dates";
import { useMe } from "@/shared/use-me";
import { AppBar } from "@/ui/mobile/app-bar";
import { Badge, EmptyState, ListSkeleton, Row, Section } from "@/ui/mobile/list";
import { Amount } from "@/ui/mobile/money";
import { Segmented } from "@/ui/mobile/segmented";

export default function FundsPage() {
  const [tab, setTab] = useState<"all" | "active" | "finished">("all");
  const { data, isLoading } = useFunds(tab);
  const { can } = useMe();
  return (
    <>
      <AppBar back title="Funds" />
      <main className="space-y-4">
        <Segmented value={tab} onChange={setTab} options={[{ value: "all", label: "All" }, { value: "active", label: "Active" }, { value: "finished", label: "Finished" }]} />
        {isLoading ? <ListSkeleton /> : !data?.length ? <EmptyState title="No funds here" hint="Every payment you receive becomes its own fund." /> : (
          <Section>
            {data.map((f) => (
              <div key={f.id} className="flex items-stretch">
                <div className="min-w-0 flex-1">
                  <Row href={`/money/funds/${f.id}`} title={f.name ?? f.txn.counterpartyName ?? fundTypeLabel(f.type)}
                    subtitle={<>{f.contract?.name ?? fundTypeLabel(f.type)} · {dateTime(f.txn.date, f.txn.createdAt)} <Badge tone={f.finished ? "muted" : "success"}>{f.finished ? "Finished" : "Active"}</Badge></>}
                    trailing={<div className="w-24"><Amount paise={f.remaining} className="font-semibold" /><div className="mt-1 h-1.5 overflow-hidden rounded-full bg-surface"><div className="h-full rounded-full bg-brand" style={{ width: `${Math.min(100, f.spentPct)}%` }} /></div></div>} />
                </div>
                {!f.finished && can("money:add") && (
                  <button onClick={() => openEntry({ fundTxnId: f.txnId })} aria-label={`Spend from ${f.name ?? f.txn.counterpartyName ?? "this fund"}`} className="w-16 shrink-0 border-l border-border text-xs font-semibold text-brand transition active:bg-surface">Spend</button>
                )}
              </div>
            ))}
          </Section>
        )}
      </main>
    </>
  );
}
