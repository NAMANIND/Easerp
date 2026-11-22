"use client";
import Link from "next/link";
import { use, useState } from "react";
import { useRouter } from "next/navigation";
import { FilePlus2, FileText, HandCoins, Pencil, Printer, Share2 } from "lucide-react";
import { CustomerDialog } from "@/features/billing/desktop/customer-dialog";
import { BillStatusPill, ChallanStatusPill, FilterTabs, Pill, printHtml, rupees, shareText } from "@/features/billing/desktop/common";
import { PaymentDialog } from "@/features/billing/desktop/payment-dialog";
import { useBillingMutation, useBillsList, useChallans, useCustomerDetail, usePayments, useStatement } from "@/features/billing/hooks";
import { api, ApiError } from "@/shared/api-client";
import { shortDate } from "@/shared/dates";
import { ReasonModal } from "@/ui/admin/reason-modal";
import { DataTable, PageHeader, Panel, StatCard } from "@/ui/desktop/page";
import { Amount } from "@/ui/mobile/money";
import { toast } from "@/ui/mobile/toast";
import { Button } from "@/ui/primitives/button";

const TABS = [["overview", "Overview"], ["bills", "Bills"], ["payments", "Payments"], ["statement", "Statement"]] as const;

export default function CustomerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const { data: s, isLoading } = useStatement(id);
  const { data: c } = useCustomerDetail(id);
  const [tab, setTab] = useState<(typeof TABS)[number][0]>("overview");
  const [paying, setPaying] = useState(false);
  const [editing, setEditing] = useState(false);
  const [voiding, setVoiding] = useState<{ id: string } | null>(null);
  const bills = useBillsList({ customerId: id });
  const challans = useChallans(id);
  const payments = usePayments(id);
  const voidM = useBillingMutation((v: { id: string; reason: string }) => api.post(`/api/v1/payments/${v.id}/void`, { reason: v.reason }));
  const credit = s ? BigInt(s.credit) > 0n : false;
  const aging: [string, string][] = s ? [["Not yet due", s.aging.notDue], ["1–15 days late", s.aging.d1to15], ["16–30 days late", s.aging.d16to30], ["Over 30 days late", s.aging.d30plus]] : [];

  const statementRows = () => [...(s?.entries ?? [])].map((e) => `<tr><td>${shortDate(e.date)}</td><td>${e.label}</td><td class="r">${BigInt(e.debit) > 0n ? rupees(e.debit) : ""}</td><td class="r">${BigInt(e.credit) > 0n ? rupees(e.credit) : ""}</td><td class="r">${rupees(e.balance)}</td></tr>`).join("");

  return (
    <>
      <PageHeader title={s?.customer.name ?? "Customer"} description={[s?.customer.phone, s?.customer.gstin && `GSTIN ${s.customer.gstin}`].filter(Boolean).join(" · ") || undefined}
        actions={<>
          <Button size="sm" variant="outline" onClick={() => setEditing(true)} disabled={!c}><Pencil size={15} />Edit</Button>
          <Link href={`/billing/challans/new?customerId=${id}`}><Button size="sm" variant="outline"><FilePlus2 size={15} />Challan</Button></Link>
          <Link href={`/billing/bills/new?customerId=${id}`}><Button size="sm" variant="outline"><FileText size={15} />Bill</Button></Link>
          <Button size="sm" onClick={() => setPaying(true)}><HandCoins size={15} />Record payment</Button>
        </>} />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label={credit ? "Advance credit" : "To receive"} loading={isLoading} value={s && <Amount paise={credit ? s.credit : s.balance} tone={credit ? "in" : "none"} />} />
        <StatCard label="Overdue" loading={isLoading} value={s && <Amount paise={s.overdueTotal} className={BigInt(s.overdueTotal) > 0n ? "text-danger" : ""} />} />
        <StatCard label="Not billed yet" loading={isLoading} value={s && <Amount paise={s.unbilledTotal} />} hint={s ? `${s.unbilledCount} open challans` : undefined} />
        <StatCard label="Credit days" value={c?.creditDays ?? "Default"} />
      </div>

      <div className="mb-4"><FilterTabs value={tab} onChange={setTab} options={TABS} /></div>

      {tab === "overview" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Panel title="Ageing of dues"><ul className="divide-y divide-border">{aging.map(([l, v]) => <li key={l} className="flex justify-between px-5 py-3 text-sm"><span>{l}</span><Amount paise={v} className="font-semibold" /></li>)}</ul></Panel>
          <Panel title="Details">
            <dl className="divide-y divide-border text-sm">
              {([["Phone", c?.phone], ["Address", c?.address], ["GSTIN", c?.gstin], ["State code", c?.stateCode], ["PAN", c?.pan], ["Old dues", c ? `₹${rupees(c.openingBalance)}` : null], ["Notes", c?.notes]] as const).map(([l, v]) => (
                <div key={l} className="flex justify-between gap-6 px-5 py-3"><dt className="text-muted">{l}</dt><dd className="text-right font-medium">{v || "—"}</dd></div>
              ))}
            </dl>
          </Panel>
        </div>
      )}

      {tab === "bills" && (
        <div className="space-y-6">
          <Panel title="Bills">
            <DataTable rows={bills.data} loading={bills.isLoading} empty="No bills for this customer yet." onRowClick={(b) => router.push(`/billing/bills/${b.id}`)}
              columns={[
                { key: "n", header: "Bill", cell: (b) => <span className="font-medium">{b.number}</span> },
                { key: "d", header: "Date", cell: (b) => <span className="text-muted">{shortDate(b.date)}</span> },
                { key: "due", header: "Due", cell: (b) => <span className="text-muted">{shortDate(b.dueDate)}</span> },
                { key: "s", header: "Status", cell: (b) => <BillStatusPill bill={b} /> },
                { key: "o", header: "Outstanding", align: "right", cell: (b) => b.payment && b.status === "ACTIVE" ? <Amount paise={b.payment.outstanding} /> : <span className="text-muted">—</span> },
                { key: "t", header: "Total", align: "right", cell: (b) => <Amount paise={b.total} className="font-semibold" /> },
              ]} />
          </Panel>
          <Panel title="Challans">
            <DataTable rows={challans.data} loading={challans.isLoading} empty="No challans."
              columns={[
                { key: "n", header: "Challan", cell: (x) => <span className="font-medium">{x.bookNo}/{x.billNo}</span> },
                { key: "d", header: "Date", cell: (x) => <span className="text-muted">{shortDate(x.date)}</span> },
                { key: "s", header: "Status", cell: (x) => <ChallanStatusPill status={x.status} /> },
                { key: "t", header: "Total", align: "right", cell: (x) => <Amount paise={x.total} className="font-semibold" /> },
              ]} />
          </Panel>
        </div>
      )}

      {tab === "payments" && (
        <Panel title="Payments">
          <DataTable rows={payments.data} loading={payments.isLoading} empty="No payments yet."
            columns={[
              { key: "d", header: "Date", cell: (p) => <span className={p.voidedAt ? "text-muted line-through" : ""}>{shortDate(p.date)}</span> },
              { key: "m", header: "Mode", cell: (p) => <Pill tone="gray">{p.mode}</Pill> },
              { key: "r", header: "Reference", cell: (p) => <span className="text-muted">{p.reference ?? "—"}</span> },
              { key: "f", header: "Fund", cell: (p) => p.fundId && !p.voidedAt ? <Link href={`/money/funds/${p.fundId}`} className="font-medium text-brand">Open fund</Link> : <span className="text-muted">—</span> },
              { key: "a", header: "Amount", align: "right", cell: (p) => <Amount paise={p.amount} tone={p.voidedAt ? "none" : "in"} className={p.voidedAt ? "text-muted line-through" : "font-semibold"} /> },
              { key: "v", header: "", align: "right", cell: (p) => p.voidedAt ? <Pill tone="red">Void</Pill> : <button onClick={() => setVoiding({ id: p.id })} className="text-xs font-medium text-muted hover:text-danger">Void</button> },
            ]} />
        </Panel>
      )}

      {tab === "statement" && (
        <Panel title="Statement" action={s && <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={() => printHtml(`Statement · ${s.customer.name}`, `<table><thead><tr><th>Date</th><th>Details</th><th class="r">Debit</th><th class="r">Credit</th><th class="r">Balance</th></tr></thead><tbody>${statementRows()}</tbody></table><p><b>Balance due: ₹${rupees(s.balance)}</b></p>`)}><Printer size={15} />Print</Button>
          <Button size="sm" variant="outline" onClick={() => shareText(`Statement · ${s.customer.name}`, `${s.customer.name} statement\n${s.entries.map((e) => `${shortDate(e.date)}  ${e.label}  ${BigInt(e.credit) > 0n ? "-" + rupees(e.credit) : rupees(e.debit)}`).join("\n")}\nBalance due: ₹${rupees(s.balance)}`)}><Share2 size={15} />Share</Button>
        </div>}>
          <DataTable rows={s ? [...s.entries].reverse().map((e, i) => ({ ...e, id: String(i) })) : undefined} loading={isLoading} empty="No entries."
            columns={[
              { key: "d", header: "Date", cell: (e) => <span className="text-muted">{shortDate(e.date)}</span> },
              { key: "l", header: "Details", cell: (e) => <span className="font-medium">{e.label}</span> },
              { key: "db", header: "Debit", align: "right", cell: (e) => BigInt(e.debit) > 0n ? <Amount paise={e.debit} /> : "" },
              { key: "cr", header: "Credit", align: "right", cell: (e) => BigInt(e.credit) > 0n ? <Amount paise={e.credit} tone="in" /> : "" },
              { key: "b", header: "Balance", align: "right", cell: (e) => <Amount paise={e.balance} className="font-semibold" /> },
            ]} />
        </Panel>
      )}

      {paying && s && <PaymentDialog open onClose={() => setPaying(false)} customer={{ id, name: s.customer.name }} />}
      {editing && c && <CustomerDialog open onClose={() => setEditing(false)} customer={c} />}
      <ReasonModal open={!!voiding} onClose={() => setVoiding(null)} title="Void this payment" description="It stays visible, struck through, and its fund is removed." confirmLabel="Void payment" danger busy={voidM.isPending}
        onConfirm={(reason) => voidM.mutate({ id: voiding!.id, reason }, { onSuccess: () => { toast("Payment voided"); setVoiding(null); }, onError: (e) => toast(e instanceof ApiError ? e.message : "Failed", { tone: "error" }) })} />
    </>
  );
}
