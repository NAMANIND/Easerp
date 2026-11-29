"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Plus } from "lucide-react";
import { ContractModal } from "@/features/money/desktop/contract-modal";
import { useAllContracts } from "@/features/money/hooks";
import type { Contract } from "@/features/money/types";
import { useMe } from "@/shared/use-me";
import { Amount } from "@/ui/mobile/money";
import { Button } from "@/ui/primitives/button";
import { Tag } from "@/ui/desktop/money-chips";
import { DataTable, PageHeader, Panel } from "@/ui/desktop/page";
import { cn } from "@/ui/cn";

export default function ContractsPage() {
  const router = useRouter();
  const { data, isLoading } = useAllContracts();
  const { can } = useMe();
  const [tab, setTab] = useState<"ALL" | "ACTIVE" | "CLOSED">("ALL");
  const [creating, setCreating] = useState(false);
  const rows = data?.filter((c) => tab === "ALL" || (c.status ?? "ACTIVE") === tab);
  return (
    <>
      <PageHeader title="Contracts" description="Group the payments and spending of one job."
        actions={can("money:add") && <Button size="sm" onClick={() => setCreating(true)}><Plus size={16} />New contract</Button>} />
      <Panel>
        <div className="border-b border-border px-5 py-3">
          <div role="tablist" className="inline-flex rounded-lg bg-surface p-0.5 text-sm font-semibold">
            {([["ALL", "All"], ["ACTIVE", "Active"], ["CLOSED", "Closed"]] as const).map(([v, l]) => <button key={v} role="tab" aria-selected={tab === v} onClick={() => setTab(v)} className={cn("rounded-md px-4 py-1.5", tab === v ? "bg-bg shadow-sm" : "text-muted")}>{l}</button>)}
          </div>
        </div>
        <DataTable<Contract> rows={rows} loading={isLoading} empty={tab === "CLOSED" ? "No closed contracts." : "No contracts yet. Create one to group a job's payments."} onRowClick={(c) => router.push(`/money/contracts/${c.id}`)}
          columns={[
            { key: "name", header: "Contract", cell: (c) => <span className="font-medium">{c.name}</span> },
            { key: "status", header: "Status", cell: (c) => c.status === "CLOSED" ? <Tag>Closed</Tag> : <Tag tone="success">Active</Tag> },
            { key: "received", header: "Received", align: "right", cell: (c) => <Amount paise={c.received} /> },
            { key: "spent", header: "Spent", align: "right", cell: (c) => <Amount paise={c.spent} className="text-muted" /> },
            { key: "bar", header: "Used", className: "w-40", cell: (c) => { const pct = Number(c.received) > 0 ? Math.min(100, (Number(c.spent) / Number(c.received)) * 100) : 0; return <div className="h-2 overflow-hidden rounded-full bg-surface"><div className="h-full rounded-full bg-brand" style={{ width: `${pct}%` }} /></div>; } },
            { key: "left", header: "Left", align: "right", cell: (c) => <Amount paise={c.left} className="font-semibold" /> },
          ]} />
      </Panel>
      {creating && <ContractModal open onClose={() => setCreating(false)} onSaved={(id) => router.push(`/money/contracts/${id}`)} />}
    </>
  );
}
