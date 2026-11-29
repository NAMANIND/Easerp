"use client";
import Link from "next/link";
import { PayPayableSheet } from "@/features/money/mobile/pay-payable-sheet";
import { usePayables } from "@/features/money/hooks";
import type { Payable } from "@/features/money/types";
import { useMe } from "@/shared/use-me";
import { Button } from "@/ui/primitives/button";
import { AppBar } from "@/ui/mobile/app-bar";
import { Badge, EmptyState, ListSkeleton, Row, Section } from "@/ui/mobile/list";
import { Amount } from "@/ui/mobile/money";
import { Segmented } from "@/ui/mobile/segmented";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";

function Payables() {
  const { can } = useMe();
  const [paying, setPaying] = useState<Payable | null>(null);
  const [tab, setTab] = useState<"all" | "open" | "overdue" | "paid">(useSearchParams().get("filter") === "overdue" ? "overdue" : "all");
  const { data, isLoading } = usePayables(tab === "overdue" ? "open" : tab);
  const rows = (data ?? []).filter((p) => tab !== "overdue" || p.overdue);
  return (
    <>
      <AppBar back title="To pay" />
      <main className="space-y-4 pb-8">
        <Segmented value={tab} onChange={setTab} options={[{ value: "all", label: "All" }, { value: "open", label: "Open" }, { value: "overdue", label: "Overdue" }, { value: "paid", label: "Paid" }]} />
        {isLoading ? <ListSkeleton /> : !rows.length ? <EmptyState title={tab === "overdue" ? "Nothing is overdue" : tab === "paid" ? "Nothing paid yet" : "Nothing to pay"} hint="Credit purchases you add with “Pay later” show up here." /> : (
          <Section>
            {rows.map((p) => (
              <div key={p.id} className="flex items-center">
                <Link href={`/money/payables/${p.id}`} className="min-w-0 flex-1">
                  <Row title={p.partyName} chevron={false}
                    subtitle={<>{p.category?.name ?? "Purchase"} · {p.ageDays}d {p.overdue && <Badge tone="danger">Overdue</Badge>} {p.status === "PARTIAL" && <Badge tone="warning">Part paid</Badge>} {p.status === "PAID" && <Badge tone="success">Paid</Badge>} {p.status === "VOID" && <Badge tone="danger">Deleted</Badge>}</>}
                    trailing={<div><Amount paise={p.remaining} className="font-semibold" /><p className="text-xs text-muted">of <Amount paise={p.amount} /></p></div>} />
                </Link>
                {can("money:add") && (p.status === "OPEN" || p.status === "PARTIAL") && <Button size="sm" variant="soft" className="mr-3 shrink-0" onClick={() => setPaying(p)}>Pay</Button>}
              </div>
            ))}
          </Section>
        )}
      </main>
      <PayPayableSheet key={paying?.id ?? "none"} payable={paying} open={!!paying} onClose={() => setPaying(null)} />
    </>
  );
}

export default function PayablesPage() { return <Suspense><Payables /></Suspense>; }
