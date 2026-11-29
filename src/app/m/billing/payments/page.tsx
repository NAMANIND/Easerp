"use client";
import { useState } from "react";
import { paymentsCsv } from "@/features/billing/csv";
import { PERIODS, rangeFor } from "@/features/billing/desktop/common";
import { usePaymentPages } from "@/features/billing/desktop/lists";
import { CsvButton } from "@/features/export/csv-button";
import { dateTime } from "@/shared/dates";
import { AppBar } from "@/ui/mobile/app-bar";
import { Avatar, Badge, EmptyState, ListSkeleton, Row, Section } from "@/ui/mobile/list";
import { Amount } from "@/ui/mobile/money";
import { Button } from "@/ui/primitives/button";
import { Chip } from "@/ui/primitives/chip";

const RANGES = [...PERIODS, ["all", "All time"]] as const;

/** Every payment received, newest first, for a period. Tap one to open that customer. */
export default function AllPaymentsPage() {
  const [kind, setKind] = useState<string>("month");
  const [from, to] = kind === "all" ? ["", ""] : rangeFor(kind);
  const filters = { from: from || undefined, to: to || undefined };
  const list = usePaymentPages(filters);
  const live = (list.items ?? []).filter((p) => !p.voidedAt);
  const total = live.reduce((s, p) => s + BigInt(p.amount), 0n);
  return (
    <>
      <AppBar back title="All payments" action={<CsvButton filename="payments.csv" load={() => paymentsCsv(filters)} />} />
      <main className="space-y-4 pb-6">
        <div className="no-scrollbar flex gap-2 overflow-x-auto px-4">{RANGES.map(([v, l]) => <Chip key={v} active={kind === v} onClick={() => setKind(v)}>{l}</Chip>)}</div>
        {list.items && <p className="px-5 text-sm text-muted">{live.length} payment{live.length === 1 ? "" : "s"} · <Amount paise={total} className="font-semibold text-ink" /> received{list.hasMore ? " so far" : ""}</p>}
        {list.isLoading ? <ListSkeleton /> : !list.items?.length ? <EmptyState title="No payments" hint="Payments you record show up here." /> : (
          <>
            <Section>
              {list.items.map((p) => (
                <Row key={p.id} href={`/billing/customers/${p.customer.id}`} leading={<Avatar name={p.customer.name} />}
                  title={<span className={p.voidedAt ? "text-muted line-through" : ""}>{p.customer.name}</span>}
                  subtitle={<span className="flex items-center gap-2">{dateTime(p.date, p.createdAt)} · {p.mode.toLowerCase()}{p.voidedAt && <Badge tone="danger">Deleted</Badge>}</span>}
                  trailing={<Amount paise={p.amount} tone={p.voidedAt ? "none" : "in"} className={`font-semibold ${p.voidedAt ? "line-through opacity-50" : ""}`} />} />
              ))}
            </Section>
            {list.hasMore && <div className="px-4"><Button full variant="outline" disabled={list.fetchingMore} onClick={list.loadMore}>{list.fetchingMore ? "Loading…" : "Load more"}</Button></div>}
          </>
        )}
      </main>
    </>
  );
}
