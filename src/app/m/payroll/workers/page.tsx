"use client";
import { Can } from "@/ui/can";
import Link from "next/link";
import { useState } from "react";
import { Plus, Search } from "lucide-react";
import { useWorkers } from "@/features/payroll/hooks";
import { AppBar } from "@/ui/mobile/app-bar";
import { Amount } from "@/ui/mobile/money";
import { Avatar, Badge, EmptyState, ListSkeleton, Row, Section } from "@/ui/mobile/list";
import { Chip } from "@/ui/primitives/chip";

const FILTERS = [["all", "All"], ["to_pay", "To pay"], ["owes_advance", "Owes advance"], ["weekly", "Weekly"], ["daily", "Daily"], ["monthly", "Monthly"], ["left", "Left"]] as const;

export default function WorkersPage() {
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<(typeof FILTERS)[number][0]>("all");
  const { data, isLoading } = useWorkers({ q, filter });
  return (
    <>
      <AppBar back title="Workers" action={
        <Can p="payroll:rates"><Link href="/payroll/workers/new" aria-label="Add worker" className="grid size-11 place-items-center rounded-full text-brand active:bg-surface"><Plus size={26} /></Link></Can>
      } />
      <main className="space-y-4">
        <div className="relative mx-4">
          <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name or phone" inputMode="search"
            className="h-11 w-full rounded-xl bg-surface pl-11 pr-4 text-base outline-none focus:ring-2 focus:ring-brand/30" />
        </div>
        <div className="no-scrollbar flex gap-2 overflow-x-auto px-4">
          {FILTERS.map(([v, l]) => <Chip key={v} active={filter === v} onClick={() => setFilter(v)}>{l}</Chip>)}
        </div>
        {isLoading ? <ListSkeleton /> : !data?.length ? (
          <EmptyState title="No workers found" hint={q ? "Try a different name." : "Add your first worker with the + button."} />
        ) : (
          <Section>
            {data.map((w) => {
              const owes = BigInt(w.balance) < 0n;
              return (
                <Row key={w.id} href={`/payroll/workers/${w.id}`} leading={<Avatar name={w.name} tone={w.leftOn ? "muted" : "brand"} />}
                  title={<span className="flex items-center gap-2">{w.name}{w.leftOn && <Badge>Left</Badge>}</span>}
                  subtitle={w.sites.map((s) => s.siteName).join(", ") || "No site yet"}
                  trailing={owes ? <div><Amount paise={(-BigInt(w.balance)).toString()} tone="out" className="font-semibold" /><p className="text-xs text-muted">advance</p></div>
                    : BigInt(w.toPayNow) > 0n ? <div><Amount paise={w.toPayNow} className="font-semibold" /><p className="text-xs text-muted">to pay</p></div> : null} />
              );
            })}
          </Section>
        )}
      </main>
    </>
  );
}
