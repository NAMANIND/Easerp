"use client";
import { useState } from "react";
import { Search } from "lucide-react";
import { useBillsList } from "@/features/billing/hooks";
import { billsCsv } from "@/features/billing/csv";
import { CsvButton } from "@/features/export/csv-button";
import { BillBadge } from "@/features/billing/mobile/bill-badge";
import { shortDate, dateTime } from "@/shared/dates";
import { AppBar } from "@/ui/mobile/app-bar";
import { Avatar, EmptyState, ListSkeleton, Row, Section } from "@/ui/mobile/list";
import { Amount } from "@/ui/mobile/money";
import { Chip } from "@/ui/primitives/chip";

const FILTERS = [["", "All"], ["unpaid", "Unpaid"], ["partial", "Part paid"], ["overdue", "Overdue"], ["paid", "Paid"], ["void", "Deleted"]] as const;

/** All bills: search by number or customer, filter by payment state. */
export default function AllBillsPage() {
  const [q, setQ] = useState("");
  const [f, setF] = useState<string>("");
  const { data, isLoading } = useBillsList({ q, paymentStatus: f });
  return (
    <>
      <AppBar back title="All bills" action={<CsvButton filename="bills.csv" load={() => billsCsv({ q, paymentStatus: f })} />} />
      <main className="space-y-4">
        <div className="relative mx-4">
          <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search bill number or customer" className="h-11 w-full rounded-xl bg-surface pl-11 pr-4 outline-none focus:ring-2 focus:ring-brand/30" />
        </div>
        <div className="no-scrollbar flex gap-2 overflow-x-auto px-4">{FILTERS.map(([v, l]) => <Chip key={v} active={f === v} onClick={() => setF(v)}>{l}</Chip>)}</div>
        {isLoading ? <ListSkeleton /> : !data?.length ? <EmptyState title="No bills found" hint={q || f ? "Try a different search or filter." : "Make your first bill from Billing."} /> : (
          <Section>
            {data.map((b) => (
              <Row key={b.id} href={`/billing/bills/${b.id}`} leading={<Avatar name={b.customer.name} />} title={b.customer.name}
                subtitle={<span className="flex items-center gap-2">{b.number} · {dateTime(b.date, b.createdAt)} <BillBadge bill={b} /></span>}
                trailing={<div><Amount paise={b.total} className={`font-semibold ${b.status === "VOID" ? "line-through opacity-50" : ""}`} />
                  {b.payment && b.payment.status !== "paid" && b.status === "ACTIVE" && <p className="text-xs text-muted">due <Amount paise={b.payment.outstanding} /></p>}</div>} />
            ))}
          </Section>
        )}
      </main>
    </>
  );
}
