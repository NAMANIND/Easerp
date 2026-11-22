"use client";
import Link from "next/link";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { ChallanStatusPill, CustomerPicker, FilterTabs } from "@/features/billing/desktop/common";
import { useBillingMutation } from "@/features/billing/hooks";
import type { Challan } from "@/features/billing/types";
import { api, ApiError } from "@/shared/api-client";
import { shortDate } from "@/shared/dates";
import { ReasonModal } from "@/ui/admin/reason-modal";
import { DataTable, Modal, PageHeader, Panel } from "@/ui/desktop/page";
import { Amount } from "@/ui/mobile/money";
import { toast } from "@/ui/mobile/toast";
import { Button } from "@/ui/primitives/button";

const STATUS = [["", "All"], ["OPEN", "Open"], ["BILLED", "Billed"], ["PAPER_ONLY", "Paper only"], ["VOID", "Void"]] as const;
interface ChallanFull extends Challan { items: { id: string; name: string; qty: string; unit: string; rate: string; amount: string }[]; note: string | null; voidReason: string | null }

export default function ChallansPage() {
  const [status, setStatus] = useState<(typeof STATUS)[number][0]>("");
  const [customer, setCustomer] = useState<{ id: string; name: string } | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [voiding, setVoiding] = useState<string | null>(null);
  const list = useQuery({
    queryKey: ["challans-all", status, customer?.id],
    queryFn: async () => (await api.list<Challan>(`/api/v1/challans?limit=100${status ? `&status=${status}` : ""}${customer ? `&customerId=${customer.id}` : ""}`)).items,
  });
  const detail = useQuery({ queryKey: ["challan", open], enabled: !!open, queryFn: () => api.get<ChallanFull>(`/api/v1/challans/${open}`) });
  const voidM = useBillingMutation((v: { id: string; reason: string }) => api.post(`/api/v1/challans/${v.id}/void`, { reason: v.reason }));
  const d = detail.data;
  return (
    <>
      <PageHeader title="Challans" description="The paper bills you give with goods, recorded as written."
        actions={<Link href="/billing/challans/new"><Button size="sm"><Plus size={16} />Add challan</Button></Link>} />
      <Panel>
        <div className="flex flex-wrap items-end gap-4 border-b border-border p-4">
          <FilterTabs value={status} onChange={setStatus} options={STATUS} />
          <div className="w-64"><CustomerPicker value={customer} onChange={setCustomer} label="Customer" /></div>
          {customer && <button onClick={() => setCustomer(null)} className="pb-2 text-sm font-medium text-brand">Clear</button>}
        </div>
        <DataTable rows={list.data} loading={list.isLoading} empty="No challans match." onRowClick={(c) => setOpen(c.id)}
          columns={[
            { key: "n", header: "Book / bill no.", cell: (c) => <span className="font-medium">{c.bookNo}/{c.billNo}</span> },
            { key: "c", header: "Customer", cell: (c) => c.customer.name },
            { key: "d", header: "Date", cell: (c) => <span className="text-muted">{shortDate(c.date)}</span> },
            { key: "s", header: "Status", cell: (c) => <ChallanStatusPill status={c.status} /> },
            { key: "t", header: "Total", align: "right", cell: (c) => <Amount paise={c.total} className="font-semibold" /> },
          ]} />
      </Panel>

      <Modal open={!!open} onClose={() => setOpen(null)} title={d ? `Challan ${d.bookNo}/${d.billNo}` : "Challan"} width="max-w-xl">
        {!d ? <p className="py-8 text-center text-sm text-muted">Loading…</p> : (
          <div className="space-y-4">
            <div className="flex items-center justify-between"><div><p className="font-semibold">{d.customer.name}</p><p className="text-sm text-muted">{shortDate(d.date)}</p></div><ChallanStatusPill status={d.status} /></div>
            <table className="w-full text-sm"><thead className="text-left text-xs uppercase text-muted"><tr><th className="pb-2">Item</th><th className="pb-2 text-right">Qty</th><th className="pb-2 text-right">Rate</th><th className="pb-2 text-right">Amount</th></tr></thead>
              <tbody className="divide-y divide-border">{d.items.map((i) => <tr key={i.id}><td className="py-2">{i.name}</td><td className="py-2 text-right">{Number(i.qty)} {i.unit}</td><td className="py-2 text-right"><Amount paise={i.rate} /></td><td className="py-2 text-right font-medium"><Amount paise={i.amount} /></td></tr>)}</tbody></table>
            <p className="text-right text-lg font-bold"><Amount paise={d.total} /></p>
            {d.voidReason && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-danger">Voided: {d.voidReason}</p>}
            <div className="flex justify-end gap-2">
              {d.status === "OPEN" && <Link href={`/billing/bills/new?customerId=${d.customer.id}`}><Button size="sm" variant="outline">Make bill</Button></Link>}
              {d.status !== "VOID" && d.status !== "BILLED" && <Button size="sm" variant="danger" onClick={() => setVoiding(d.id)}>Void</Button>}
            </div>
          </div>
        )}
      </Modal>
      <ReasonModal open={!!voiding} onClose={() => setVoiding(null)} title="Void this challan" confirmLabel="Void challan" danger busy={voidM.isPending}
        onConfirm={(reason) => voidM.mutate({ id: voiding!, reason }, { onSuccess: () => { toast("Challan voided"); setVoiding(null); setOpen(null); list.refetch(); }, onError: (e) => toast(e instanceof ApiError ? e.message : "Failed", { tone: "error" }) })} />
    </>
  );
}
