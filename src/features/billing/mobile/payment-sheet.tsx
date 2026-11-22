"use client";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAccounts } from "@/features/money/hooks";
import { api, ApiError } from "@/shared/api-client";
import { isoDate } from "@/shared/dates";
import { toPaise } from "@/shared/money";
import { Amount } from "@/ui/mobile/money";
import { toast } from "@/ui/mobile/toast";
import { Button } from "@/ui/primitives/button";
import { Chip } from "@/ui/primitives/chip";
import { AmountInput } from "@/ui/primitives/input";
import { Sheet } from "@/ui/primitives/sheet";
import { useBillingMutation, useBillsList } from "../hooks";
import type { PaymentPreviewResult } from "../types";

const MODES = [["CASH", "Cash"], ["UPI", "UPI"], ["BANK", "Bank"], ["CHEQUE", "Cheque"]] as const;

/** Record a customer payment. Clears the oldest dues first, or one chosen bill; it also becomes a fund in Expenses. */
export function PaymentSheet({ customerId, name, due, open, onClose, billId }: { customerId: string; name: string; due: string; open: boolean; onClose: () => void; billId?: string }) {
  const { data: accounts } = useAccounts();
  const { data: bills } = useBillsList({ customerId });
  const [amount, setAmount] = useState("");
  const [mode, setMode] = useState<(typeof MODES)[number][0]>("CASH");
  const [accountId, setAccountId] = useState("");
  const [apply, setApply] = useState<"oldest" | "bill">(billId ? "bill" : "oldest");
  const [pickedBill, setPickedBill] = useState<string>(billId ?? "");
  const openBills = (bills ?? []).filter((b) => b.status === "ACTIVE" && b.payment && BigInt(b.payment.outstanding) > 0n);
  const account = accountId || (mode === "CASH" ? accounts?.find((a) => a.kind === "CASH")?.id : accounts?.find((a) => a.kind === "BANK")?.id) || accounts?.[0]?.id || "";
  const chosenBill = pickedBill || openBills[0]?.id || "";
  const applyBody = apply === "bill" && chosenBill ? { mode: "bill", billId: chosenBill } : { mode: "oldest" };
  const ready = !!amount && Number(amount) > 0;

  const preview = useQuery({
    queryKey: ["payment-preview", customerId, amount, apply, chosenBill],
    enabled: open && ready && !(apply === "bill" && !chosenBill),
    queryFn: () => api.post<PaymentPreviewResult>("/api/v1/payments/preview", { customerId, amount: toPaise(amount).toString(), apply: applyBody }),
  });
  const m = useBillingMutation(() => api.post("/api/v1/payments", { customerId, amount: toPaise(amount).toString(), mode, date: isoDate(), accountId: account, apply: applyBody }));
  return (
    <Sheet open={open} onClose={onClose} title={`Payment from ${name}`}>
      <div className="space-y-5">
        {BigInt(due) > 0n && <p className="text-sm text-muted">Currently due <Amount paise={due} className="font-semibold text-ink" /></p>}
        <AmountInput value={amount} onChange={setAmount} autoFocus />
        <div className="flex flex-wrap gap-2">{MODES.map(([v, l]) => <Chip key={v} active={mode === v} onClick={() => { setMode(v); setAccountId(""); }}>{l}</Chip>)}</div>
        <div className="flex flex-wrap gap-2">{accounts?.map((a) => <Chip key={a.id} active={account === a.id} onClick={() => setAccountId(a.id)}>{a.name}</Chip>)}</div>

        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">What should it clear?</p>
          <div className="flex gap-2"><Chip active={apply === "oldest"} onClick={() => setApply("oldest")}>Oldest first</Chip><Chip active={apply === "bill"} disabled={!openBills.length} onClick={() => setApply("bill")}>A specific bill</Chip></div>
          {apply === "bill" && (
            <div className="max-h-40 divide-y divide-border overflow-y-auto rounded-xl border border-border">
              {openBills.map((b) => (
                <button key={b.id} onClick={() => setPickedBill(b.id)} className={`flex w-full items-center justify-between px-4 py-3 text-left ${chosenBill === b.id ? "bg-brand-soft" : ""}`}>
                  <span className="font-medium">{b.number}</span><span className="text-sm text-muted">due <Amount paise={b.payment!.outstanding} /></span>
                </button>
              ))}
            </div>
          )}
        </div>

        {ready && preview.data && (
          <div className="space-y-1.5 rounded-xl bg-surface p-4 text-sm" aria-live="polite">
            <p className="font-semibold">This payment will</p>
            {preview.data.clears.map((c, i) => (
              <p key={i} className="flex justify-between gap-3"><span>{c.clearsFully ? "Clear" : "Reduce"} {c.label}</span><span className="text-muted">{c.clearsFully ? <Amount paise={c.amount} /> : <>→ <Amount paise={c.outstandingAfter} /> left</>}</span></p>
            ))}
            {BigInt(preview.data.advanceCredit) > 0n && <p className="flex justify-between"><span>Keep as advance credit</span><Amount paise={preview.data.advanceCredit} className="font-semibold text-success" /></p>}
          </div>
        )}

        <Button full size="lg" disabled={!ready || !account || m.isPending || (apply === "bill" && !chosenBill)}
          onClick={() => m.mutate(undefined as never, { onSuccess: () => { toast("Payment recorded"); setAmount(""); onClose(); }, onError: (e) => toast(e instanceof ApiError ? e.message : "Failed", { tone: "error" }) })}>
          Save payment
        </Button>
      </div>
    </Sheet>
  );
}
