"use client";
import { Can } from "@/ui/can";
import { useState } from "react";
import Link from "next/link";
import { Plus, Search } from "lucide-react";
import { customersCsv } from "@/features/billing/csv";
import { useCustomers } from "@/features/billing/hooks";
import { CsvButton } from "@/features/export/csv-button";
import { AppBar } from "@/ui/mobile/app-bar";
import { Avatar, Badge, EmptyState, ListSkeleton, Row, Section } from "@/ui/mobile/list";
import { Amount } from "@/ui/mobile/money";
import { Chip } from "@/ui/primitives/chip";

const FILTERS = [["all", "All"], ["", "Active"], ["archived", "Archived"], ["dues", "Dues"], ["overdue", "Overdue"], ["unbilled", "Unbilled"]] as const;

export default function CustomersPage() {
  const [q, setQ] = useState("");
  const [f, setF] = useState<string>("all");
  const { data, isLoading } = useCustomers({ q, filter: f });
  return (
    <>
      <AppBar back title="Customers" action={<div className="flex"><CsvButton filename="customers.csv" load={() => customersCsv({ q, filter: f })} /><Can p="billing:challan"><Link href="/billing/customers/new" aria-label="Add customer" className="grid size-11 place-items-center rounded-full text-brand active:bg-surface"><Plus size={26} /></Link></Can></div>} />
      <main className="space-y-4">
        <div className="relative mx-4">
          <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search customers" className="h-11 w-full rounded-xl bg-surface pl-11 pr-4 outline-none focus:ring-2 focus:ring-brand/30" />
        </div>
        <div className="no-scrollbar flex gap-2 overflow-x-auto px-4">{FILTERS.map(([v, l]) => <Chip key={v} active={f === v} onClick={() => setF(v)}>{l}</Chip>)}</div>
        {isLoading ? <ListSkeleton /> : !data?.length ? <EmptyState title="No customers" hint="Add your first customer with +." /> : (
          <Section>
            {data.map((c) => (
              <Row key={c.id} href={`/billing/customers/${c.id}`} leading={<Avatar name={c.name} />} title={c.name}
                subtitle={c.active === false ? <Badge>Archived</Badge> : BigInt(c.overdueTotal) > 0n ? <Badge tone="danger">Overdue</Badge> : c.unbilledCount ? `${c.unbilledCount} unbilled` : c.phone ?? undefined}
                trailing={BigInt(c.balance) > 0n ? <div><Amount paise={c.balance} className="font-semibold" /><p className="text-xs text-muted">due</p></div> : BigInt(c.credit) > 0n ? <div><Amount paise={c.credit} tone="in" className="font-semibold" /><p className="text-xs text-muted">credit</p></div> : null} />
            ))}
          </Section>
        )}
      </main>
    </>
  );
}
