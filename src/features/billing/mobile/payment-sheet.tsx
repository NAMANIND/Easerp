"use client";
import { useState } from "react";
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
import { useBillingMutation } from "../hooks";

const MODES = [["CASH", "Cash"], ["UPI", "UPI"], ["BANK", "Bank"], ["CHEQUE", "Cheque"]] as const;

/** Record a customer payment. Applied to the oldest dues first; it also becomes a fund in Expenses. */
export function PaymentSheet({ customerId, name, due, open, onClose }: { customerId: string; name: string; due: string; open: boolean; onClose: () => void }) {
  const { data: accounts } = useAccounts();
  const [amount, setAmount] = useState("");
  const [mode, setMode] = useState<(typeof MODES)[number][0]>("CASH");
  const [accountId, setAccountId] = useState("");
  const account = accountId || (mode === "CASH" ? accounts?.find((a) => a.kind === "CASH")?.id : accounts?.find((a) => a.kind === "BANK")?.id) || accounts?.[0]?.id || "";
  const m = useBillingMutation(() => api.post("/api/v1/payments", { customerId, amount: toPaise(amount).toString(), mode, date: isoDate(), accountId: account }));
  return (
    <Sheet open={open} onClose={onClose} title={`Payment from ${name}`}>
      <div className="space-y-5">
        {BigInt(due) > 0n && <p className="text-sm text-muted">Currently due <Amount paise={due} className="font-semibold text-ink" /></p>}
        <AmountInput value={amount} onChange={setAmount} autoFocus />
        <div className="flex flex-wrap gap-2">{MODES.map(([v, l]) => <Chip key={v} active={mode === v} onClick={() => { setMode(v); setAccountId(""); }}>{l}</Chip>)}</div>
        <div className="flex flex-wrap gap-2">{accounts?.map((a) => <Chip key={a.id} active={account === a.id} onClick={() => setAccountId(a.id)}>{a.name}</Chip>)}</div>
        <Button full size="lg" disabled={!amount || Number(amount) <= 0 || !account || m.isPending}
          onClick={() => m.mutate(undefined as never, { onSuccess: () => { toast("Payment recorded"); setAmount(""); onClose(); }, onError: (e) => toast(e instanceof ApiError ? e.message : "Failed", { tone: "error" }) })}>
          Save payment
        </Button>
      </div>
    </Sheet>
  );
}
