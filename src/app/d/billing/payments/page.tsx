"use client";
import { Can } from "@/ui/can";
import Link from "next/link";
import { useState } from "react";
import { HandCoins } from "lucide-react";
import { CustomerPicker, FilterTabs, Pill, PERIODS, downloadCsv, rangeFor, rupees } from "@/features/billing/desktop/common";
import { usePaymentPages } from "@/features/billing/desktop/lists";
import { PaymentDialog } from "@/features/billing/desktop/payment-dialog";
import { useBillingMutation } from "@/features/billing/hooks";
import { api, ApiError } from "@/shared/api-client";
import { shortDate, dateTime } from "@/shared/dates";
import { ReasonModal } from "@/ui/admin/reason-modal";
import { DataTable, PageHeader, Panel } from "@/ui/desktop/page";
import { LoadMore } from "@/ui/desktop/paging";
import { Amount } from "@/ui/mobile/money";
import { toast } from "@/ui/mobile/toast";
import { Button } from "@/ui/primitives/button";

const RANGES = [...PERIODS, ["all", "All time"]] as const;

export default function PaymentsPage() {
  const [kind, setKind] = useState<(typeof RANGES)[number][0]>("month");
  const [customer, setCustomer] = useState<{ id: string; name: string } | null>(null);
  const [adding, setAdding] = useState(false);
  const [voiding, setVoiding] = useState<string | null>(null);
  const [from, to] = kind === "all" ? ["", ""] : rangeFor(kind);
  const list = usePaymentPages({ customerId: customer?.id, from: from || undefined, to: to || undefined });
  const voidM = useBillingMutation((v: { id: string; reason: string }) => api.post(`/api/v1/payments/${v.id}/void`, { reason: v.reason }));
  const total = (list.items ?? []).reduce((s, p) => s + (p.voidedAt ? 0n : BigInt(p.amount)), 0n);
  return (
    <>
      <PageHeader title="Payments" description={list.items ? `${list.items.filter((p) => !p.voidedAt).length} payments · ₹${(Number(total) / 100).toLocaleString("en-IN")} received` : undefined}
        actions={<>
          <Button size="sm" variant="outline" disabled={!list.items?.length} onClick={() => downloadCsv("payments.csv", ["Date", "Customer", "Mode", "Reference", "Amount", "Status"], (list.items ?? []).map((p) => [p.date.slice(0, 10), p.customer.name, p.mode, p.reference ?? "", rupees(p.amount), p.voidedAt ? "Void" : "OK"]))}>Export CSV</Button>
          <Can p="billing:payment"><Button size="sm" onClick={() => setAdding(true)}><HandCoins size={16} />Record payment</Button></Can>
        </>} />
      <Panel>
        <div className="flex flex-wrap items-end gap-4 border-b border-border p-4">
          <FilterTabs value={kind} onChange={setKind} options={RANGES} />
          <div className="w-64"><CustomerPicker value={customer} onChange={setCustomer} /></div>
          {customer && <button onClick={() => setCustomer(null)} className="pb-2 text-sm font-medium text-brand">Clear</button>}
        </div>
        <DataTable rows={list.items} loading={list.isLoading} empty="No payments in this period."
          columns={[
            { key: "d", header: "Date", cell: (p) => <span className={p.voidedAt ? "text-muted line-through" : ""}>{dateTime(p.date, p.createdAt)}</span> },
            { key: "c", header: "Customer", cell: (p) => <Link href={`/billing/customers/${p.customer.id}`} className="font-medium hover:text-brand">{p.customer.name}</Link> },
            { key: "m", header: "Mode", cell: (p) => <Pill tone="gray">{p.mode}</Pill> },
            { key: "r", header: "Reference", cell: (p) => <span className="text-muted">{p.reference ?? "—"}</span> },
            { key: "f", header: "Fund", cell: (p) => p.fundId && !p.voidedAt ? <Link href={`/money/funds/${p.fundId}`} className="font-medium text-brand">Open fund</Link> : <span className="text-muted">—</span> },
            { key: "a", header: "Amount", align: "right", cell: (p) => <Amount paise={p.amount} tone={p.voidedAt ? "none" : "in"} className={p.voidedAt ? "text-muted line-through" : "font-semibold"} /> },
            { key: "v", header: "", align: "right", cell: (p) => p.voidedAt ? <Pill tone="red">Deleted</Pill> : <Can p="billing:void"><button onClick={() => setVoiding(p.id)} className="text-xs font-medium text-danger hover:underline">Delete</button></Can> },
          ]} />
        <LoadMore count={list.items?.length ?? 0} hasMore={list.hasMore} loading={list.fetchingMore} onMore={list.loadMore} />
      </Panel>
      {adding && <PaymentDialog open onClose={() => setAdding(false)} customer={customer ?? undefined} />}
      <ReasonModal open={!!voiding} onClose={() => setVoiding(null)} title="Delete this payment" description="It stays visible, struck through, and its fund is removed." confirmLabel="Delete payment" danger busy={voidM.isPending}
        onConfirm={(reason) => voidM.mutate({ id: voiding!, reason }, { onSuccess: () => { toast("Payment deleted"); setVoiding(null); }, onError: (e) => toast(e instanceof ApiError ? e.message : "Failed", { tone: "error" }) })} />
    </>
  );
}
