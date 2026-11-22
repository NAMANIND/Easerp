"use client";
import { useState } from "react";
import { useFunds } from "@/features/money/hooks";
import { fundTypeLabel } from "@/features/money/types";
import { shortDate } from "@/shared/dates";
import { AppBar } from "@/ui/mobile/app-bar";
import { EmptyState, ListSkeleton, Row, Section } from "@/ui/mobile/list";
import { Amount } from "@/ui/mobile/money";
import { Segmented } from "@/ui/mobile/segmented";

export default function FundsPage() {
  const [tab, setTab] = useState<"active" | "finished">("active");
  const { data, isLoading } = useFunds(tab);
  return (
    <>
      <AppBar back title="Funds" />
      <main className="space-y-4">
        <Segmented value={tab} onChange={setTab} options={[{ value: "active", label: "Active" }, { value: "finished", label: "Finished" }]} />
        {isLoading ? <ListSkeleton /> : !data?.length ? <EmptyState title="No funds here" hint="Every payment you receive becomes its own fund." /> : (
          <Section>
            {data.map((f) => (
              <Row key={f.id} href={`/money/funds/${f.id}`} title={f.name ?? f.txn.counterpartyName ?? fundTypeLabel(f.type)}
                subtitle={`${f.contract?.name ?? fundTypeLabel(f.type)} · ${shortDate(f.txn.date)}`}
                trailing={<div className="w-28"><Amount paise={f.remaining} className="font-semibold" /><div className="mt-1 h-1.5 overflow-hidden rounded-full bg-surface"><div className="h-full rounded-full bg-brand" style={{ width: `${Math.min(100, f.spentPct)}%` }} /></div></div>} />
            ))}
          </Section>
        )}
      </main>
    </>
  );
}
