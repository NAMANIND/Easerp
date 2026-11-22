"use client";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAccounts } from "@/features/money/hooks";
import { api, ApiError } from "@/shared/api-client";
import { isoDate } from "@/shared/dates";
import { toPaise } from "@/shared/money";
import { DField, DInput, DSelect } from "@/ui/desktop/controls";
import { Modal } from "@/ui/desktop/page";
import { toast } from "@/ui/mobile/toast";
import { Button } from "@/ui/primitives/button";
import { useBillingMutation, useBillsList } from "../hooks";
import type { PaymentPreviewResult } from "../types";
import { CustomerPicker, Money } from "./common";

const MODES = [["CASH", "Cash"], ["UPI", "UPI"], ["BANK", "Bank"], ["CHEQUE", "Cheque"]] as const;

/** Record a customer payment. Clears the oldest dues first, or one chosen bill; it also becomes a fund in Expenses. */
export function PaymentDialog({ customer: preset, billId, open, onClose }: { customer?: { id: string; name: string }; billId?: string; open: boolean; onClose: () => void }) {
  const [customer, setCustomer] = useState(preset ?? null);
  const { data: accounts } = useAccounts();
  const { data: bills } = useBillsList({ customerId: customer?.id });
  const [amount, setAmount] = useState("");
  const [mode, setMode] = useState<(typeof MODES)[number][0]>("CASH");
  const [accountId, setAccountId] = useState("");
  const [date, setDate] = useState(isoDate());
  const [reference, setReference] = useState("");
  const [apply, setApply] = useState<"oldest" | "bill">(billId ? "bill" : "oldest");
  const [pickedBill, setPickedBill] = useState(billId ?? "");
  const openBills = (customer ? bills ?? [] : []).filter((b) => b.status === "ACTIVE" && b.payment && BigInt(b.payment.outstanding) > 0n);
  const account = accountId || (mode === "CASH" ? accounts?.find((a) => a.kind === "CASH")?.id : accounts?.find((a) => a.kind === "BANK")?.id) || accounts?.[0]?.id || "";
  const chosenBill = pickedBill || openBills[0]?.id || "";
  const applyBody = apply === "bill" && chosenBill ? { mode: "bill", billId: chosenBill } : { mode: "oldest" };
  const ready = !!customer && !!amount && Number(amount) > 0;

  const preview = useQuery({
    queryKey: ["payment-preview-d", customer?.id, amount, apply, chosenBill],
    enabled: open && ready && !(apply === "bill" && !chosenBill),
    queryFn: () => api.post<PaymentPreviewResult>("/api/v1/payments/preview", { customerId: customer!.id, amount: toPaise(amount).toString(), apply: applyBody }),
  });
  const m = useBillingMutation(() => api.post("/api/v1/payments", { customerId: customer!.id, amount: toPaise(amount).toString(), mode, date, accountId: account, reference: reference || undefined, apply: applyBody }));

  return (
    <Modal open={open} onClose={onClose} title="Record payment" width="max-w-xl">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">{preset ? <p className="text-sm">From <b>{preset.name}</b></p> : <CustomerPicker value={customer} onChange={setCustomer} autoFocus />}</div>
        <DField label="Amount (₹)"><DInput value={amount} onChange={(e) => /^\d*(\.\d{0,2})?$/.test(e.target.value) && setAmount(e.target.value)} inputMode="decimal" autoFocus={!!preset} placeholder="0.00" /></DField>
        <DField label="Date"><DInput type="date" value={date} max={isoDate()} onChange={(e) => setDate(e.target.value)} /></DField>
        <DField label="Mode"><DSelect value={mode} onChange={(e) => { setMode(e.target.value as typeof mode); setAccountId(""); }}>{MODES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</DSelect></DField>
        <DField label="Received in"><DSelect value={account} onChange={(e) => setAccountId(e.target.value)}>{accounts?.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</DSelect></DField>
        <DField label="Reference (cheque / UTR)" className="sm:col-span-2"><DInput value={reference} onChange={(e) => setReference(e.target.value)} /></DField>
        <DField label="What should it clear?" className="sm:col-span-2">
          <DSelect value={apply === "bill" ? chosenBill || "oldest" : "oldest"} onChange={(e) => { if (e.target.value === "oldest") setApply("oldest"); else { setApply("bill"); setPickedBill(e.target.value); } }}>
            <option value="oldest">Oldest dues first</option>
            {openBills.map((b) => <option key={b.id} value={b.id}>{b.number} · due ₹{(Number(b.payment!.outstanding) / 100).toLocaleString("en-IN")}</option>)}
          </DSelect>
        </DField>
      </div>

      {ready && preview.data && (
        <div className="mt-4 space-y-1.5 rounded-lg bg-surface p-4 text-sm" aria-live="polite">
          <p className="font-semibold">This payment will</p>
          {preview.data.clears.map((c, i) => (
            <p key={i} className="flex justify-between gap-3"><span>{c.clearsFully ? "Clear" : "Reduce"} {c.label}</span><span className="text-muted">{c.clearsFully ? <Money paise={c.amount} /> : <>→ <Money paise={c.outstandingAfter} /> left</>}</span></p>
          ))}
          {BigInt(preview.data.advanceCredit) > 0n && <p className="flex justify-between"><span>Keep as advance credit</span><Money paise={preview.data.advanceCredit} className="font-semibold text-success" /></p>}
        </div>
      )}

      <div className="mt-6 flex justify-end gap-2">
        <Button variant="outline" size="sm" onClick={onClose}>Cancel</Button>
        <Button size="sm" disabled={!ready || !account || m.isPending || (apply === "bill" && !chosenBill)}
          onClick={() => m.mutate(undefined as never, { onSuccess: () => { toast("Payment recorded"); setAmount(""); onClose(); }, onError: (e) => toast(e instanceof ApiError ? e.message : "Failed", { tone: "error" }) })}>
          Save payment
        </Button>
      </div>
    </Modal>
  );
}
