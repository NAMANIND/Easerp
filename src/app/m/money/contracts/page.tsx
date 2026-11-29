"use client";
import { useState } from "react";
import { Plus } from "lucide-react";
import { ContractSheet } from "@/features/money/mobile/contract-sheet";
import { useAllContracts } from "@/features/money/hooks";
import { useMe } from "@/shared/use-me";
import { AppBar } from "@/ui/mobile/app-bar";
import { Badge, EmptyState, ListSkeleton, Row, Section } from "@/ui/mobile/list";
import { Amount } from "@/ui/mobile/money";
import { Segmented } from "@/ui/mobile/segmented";

/** Contracts: each job with what was received, spent and what is left across its funds. */
export default function ContractsPage() {
  const { data, isLoading } = useAllContracts();
  const { can } = useMe();
  const [tab, setTab] = useState<"ALL" | "ACTIVE" | "CLOSED">("ALL");
  const [adding, setAdding] = useState(false);
  const rows = (data ?? []).filter((c) => tab === "ALL" || (c.status ?? "ACTIVE") === tab);
  return (
    <>
      <AppBar back title="Contracts" action={can("money:add") && <button aria-label="New contract" onClick={() => setAdding(true)} className="grid size-11 place-items-center rounded-full text-brand active:bg-surface"><Plus size={26} /></button>} />
      <main className="space-y-4 pb-8">
        <Segmented value={tab} onChange={setTab} options={[{ value: "ALL", label: "All" }, { value: "ACTIVE", label: "Active" }, { value: "CLOSED", label: "Closed" }]} />
        {isLoading ? <ListSkeleton /> : rows.length === 0 ? (
          <EmptyState title={tab === "CLOSED" ? "No closed contracts" : "No contracts yet"} hint="A contract groups the payments and spending of one job." />
        ) : (
          <Section>
            {rows.map((c) => (
              <Row key={c.id} href={`/money/contracts/${c.id}`} title={c.name}
                subtitle={<>Received <Amount paise={c.received} /> · Spent <Amount paise={c.spent} /> <Badge tone={c.status === "CLOSED" ? "muted" : "success"}>{c.status === "CLOSED" ? "Closed" : "Active"}</Badge></>}
                trailing={<div><Amount paise={c.left} className="font-semibold" /><p className="text-xs text-muted">left</p></div>} />
            ))}
          </Section>
        )}
      </main>
      <ContractSheet open={adding} onClose={() => setAdding(false)} />
      {rows.length > 0 && tab === "CLOSED" && <p className="px-5 text-xs text-muted"><Badge>Closed</Badge> contracts keep their history.</p>}
    </>
  );
}
