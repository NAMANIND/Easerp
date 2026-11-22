"use client";
import { Suspense, useDeferredValue, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Download, Search } from "lucide-react";
import { downloadCsv, txnsToCsv } from "@/features/money/desktop/csv";
import { fetchAllTxns, useTxnPages, type DeskTxnFilters } from "@/features/money/desktop/hooks";
import { TxnPanel } from "@/features/money/desktop/txn-panel";
import { useAccounts, useCategories } from "@/features/money/hooks";
import type { Txn } from "@/features/money/types";
import { useSites } from "@/features/payroll/hooks";
import { shortDate } from "@/shared/dates";
import { Amount } from "@/ui/mobile/money";
import { toast } from "@/ui/mobile/toast";
import { Button } from "@/ui/primitives/button";
import { DInput, DSelect } from "@/ui/desktop/controls";
import { TraceTag } from "@/ui/desktop/money-chips";
import { PeriodPicker, type Range } from "@/ui/desktop/money-period";
import { DataTable, PageHeader, Panel } from "@/ui/desktop/page";

const CHIPS = [["", "All fund tracing"], ["untraced", "Not traced"], ["partly", "Partly traced"], ["traced", "Traced"], ["balance_left", "Money-in with balance left"]] as const;

function Txns() {
  const params = useSearchParams();
  const [q, setQ] = useState("");
  const [direction, setDirection] = useState(params.get("direction") ?? "");
  const [chip, setChip] = useState(params.get("chip") ?? "");
  const [period, setPeriod] = useState<Range | null>(null);
  const [categoryId, setCategoryId] = useState("");
  const [accountId, setAccountId] = useState("");
  const [siteId, setSiteId] = useState("");
  const [voided, setVoided] = useState<"include" | "exclude" | "only">("include");
  const [open, setOpen] = useState<Txn | null>(null);
  const [exporting, setExporting] = useState(false);
  const dq = useDeferredValue(q);

  const filters: DeskTxnFilters = { q: dq || undefined, direction: direction || undefined, chip: chip || undefined, from: period?.from, to: period?.to, categoryId: categoryId || undefined, accountId: accountId || undefined, siteId: siteId || undefined, voided };
  const query = useTxnPages(filters);
  const { data: categories } = useCategories();
  const { data: accounts } = useAccounts();
  const { data: sites } = useSites();
  const rows = query.data?.pages.flatMap((p) => p.items);

  async function exportCsv() {
    setExporting(true);
    try { const all = await fetchAllTxns(filters); downloadCsv(`transactions-${new Date().toISOString().slice(0, 10)}.csv`, txnsToCsv(all)); toast(`Exported ${all.length} rows`); }
    catch { toast("Could not export", { tone: "error" }); }
    setExporting(false);
  }

  return (
    <>
      <PageHeader title="Transactions" description="Every rupee in and out. Click a row to see where it came from."
        actions={<Button size="sm" variant="outline" disabled={exporting || !rows?.length} onClick={exportCsv}><Download size={15} />{exporting ? "Exporting…" : "Export CSV"}</Button>} />

      <Panel>
        <div className="space-y-3 border-b border-border p-4">
          <div className="flex flex-wrap gap-3">
            <div className="relative min-w-60 flex-1"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" /><DInput className="pl-9" placeholder="Search paid to, note or reference" value={q} onChange={(e) => setQ(e.target.value)} /></div>
            <DSelect className="w-36" value={direction} onChange={(e) => setDirection(e.target.value)} aria-label="Type"><option value="">All types</option><option value="IN">Money in</option><option value="OUT">Money out</option><option value="TRANSFER">Transfers</option></DSelect>
            <DSelect className="w-48" value={chip} onChange={(e) => setChip(e.target.value)} aria-label="Fund tracing">{CHIPS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</DSelect>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <PeriodPicker allowAll value={period} onChange={setPeriod} />
            <div className="ml-auto flex flex-wrap gap-3">
              <DSelect className="w-40" value={categoryId} onChange={(e) => setCategoryId(e.target.value)} aria-label="Category"><option value="">All categories</option>{categories?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</DSelect>
              <DSelect className="w-40" value={accountId} onChange={(e) => setAccountId(e.target.value)} aria-label="Account"><option value="">All accounts</option>{accounts?.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</DSelect>
              {!!sites?.length && <DSelect className="w-36" value={siteId} onChange={(e) => setSiteId(e.target.value)} aria-label="Site"><option value="">All sites</option>{sites.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</DSelect>}
              <DSelect className="w-36" value={voided} onChange={(e) => setVoided(e.target.value as typeof voided)} aria-label="Voided entries"><option value="include">With voided</option><option value="exclude">Hide voided</option><option value="only">Only voided</option></DSelect>
            </div>
          </div>
        </div>
        <DataTable<Txn> rows={rows} loading={query.isLoading} empty="No transactions match these filters." onRowClick={setOpen}
          columns={[
            { key: "date", header: "Date", cell: (t) => <span className="whitespace-nowrap text-muted">{shortDate(t.date)}</span> },
            { key: "what", header: "Details", cell: (t) => <div className={t.voidedAt ? "opacity-50" : ""}><p className={t.voidedAt ? "font-medium line-through" : "font-medium"}>{t.counterpartyName ?? t.category?.name ?? (t.direction === "IN" ? "Money in" : t.direction === "OUT" ? "Money out" : "Transfer")}</p><p className="text-xs text-muted">{[t.counterpartyName ? t.category?.name : null, t.note].filter(Boolean).join(" · ")}</p></div> },
            { key: "account", header: "Account", cell: (t) => <span className="text-muted">{t.toAccount ? `${t.account.name} → ${t.toAccount.name}` : t.account.name}</span> },
            { key: "trace", header: "Fund", cell: (t) => <TraceTag direction={t.direction} status={t.derived?.tracedStatus ?? ""} voided={!!t.voidedAt} /> },
            { key: "amount", header: "Amount", align: "right", cell: (t) => <span className={t.voidedAt ? "opacity-40" : ""}><Amount paise={t.amount} tone={t.direction === "IN" ? "in" : t.direction === "OUT" ? "out" : "none"} className="font-semibold" /></span> },
          ]} />
        {query.hasNextPage && <div className="border-t border-border p-3 text-center"><Button size="sm" variant="ghost" disabled={query.isFetchingNextPage} onClick={() => query.fetchNextPage()}>{query.isFetchingNextPage ? "Loading…" : "Load more"}</Button></div>}
      </Panel>
      <TxnPanel txn={open} onClose={() => setOpen(null)} />
    </>
  );
}

export default function TxnsPage() { return <Suspense><Txns /></Suspense>; }
