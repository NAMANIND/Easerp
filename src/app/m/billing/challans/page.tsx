"use client";
import { useState } from "react";
import { challansCsv } from "@/features/billing/csv";
import { useChallanPages } from "@/features/billing/desktop/lists";
import { CsvButton } from "@/features/export/csv-button";
import { dateTime } from "@/shared/dates";
import { AppBar } from "@/ui/mobile/app-bar";
import { Avatar, Badge, EmptyState, ListSkeleton, Row, Section } from "@/ui/mobile/list";
import { Amount } from "@/ui/mobile/money";
import { Button } from "@/ui/primitives/button";
import { Chip } from "@/ui/primitives/chip";

const FILTERS = [["", "All"], ["OPEN", "Open"], ["BILLED", "Billed"], ["PAPER_ONLY", "Paper only"], ["VOID", "Deleted"]] as const;
const TONE = { OPEN: "warning", BILLED: "success", PAPER_ONLY: "muted", VOID: "danger" } as const;
const LABEL = { OPEN: "Open", BILLED: "Billed", PAPER_ONLY: "Paper only", VOID: "Deleted" } as const;

/** Every challan across customers, newest first. Tap one to open that customer. */
export default function AllChallansPage() {
  const [status, setStatus] = useState<string>("");
  const list = useChallanPages({ status });
  return (
    <>
      <AppBar back title="All challans" action={<CsvButton filename="challans.csv" load={() => challansCsv({ status })} />} />
      <main className="space-y-4 pb-6">
        <div className="no-scrollbar flex gap-2 overflow-x-auto px-4">{FILTERS.map(([v, l]) => <Chip key={v} active={status === v} onClick={() => setStatus(v)}>{l}</Chip>)}</div>
        {list.isLoading ? <ListSkeleton /> : !list.items?.length ? <EmptyState title="No challans" hint={status ? "Try a different filter." : "Add your first challan from Billing."} /> : (
          <>
            <Section>
              {list.items.map((c) => (
                <Row key={c.id} href={`/billing/customers/${c.customer.id}`} leading={<Avatar name={c.customer.name} />} title={c.customer.name}
                  subtitle={<span className="flex items-center gap-2">{c.bookNo}/{c.billNo} · {dateTime(c.date, c.createdAt)}<Badge tone={TONE[c.status]}>{LABEL[c.status]}</Badge></span>}
                  trailing={<Amount paise={c.total} className={`font-semibold ${c.status === "VOID" ? "line-through opacity-50" : ""}`} />} />
              ))}
            </Section>
            {list.hasMore && <div className="px-4"><Button full variant="outline" disabled={list.fetchingMore} onClick={list.loadMore}>{list.fetchingMore ? "Loading…" : "Load more"}</Button></div>}
          </>
        )}
      </main>
    </>
  );
}
