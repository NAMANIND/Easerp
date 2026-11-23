"use client";
import { useState } from "react";
import { api, ApiError } from "@/shared/api-client";
import { isoDate } from "@/shared/dates";
import { toPaise } from "@/shared/money";
import { Amount } from "@/ui/mobile/money";
import { toast } from "@/ui/mobile/toast";
import { Button } from "@/ui/primitives/button";
import { DField, DInput, DSelect } from "@/ui/desktop/controls";
import { Modal } from "@/ui/desktop/page";
import { resolveFundChoice } from "../fund-choice";
import { useAccounts, useFunds, useMoneyMutation } from "../hooks";
import { AUTO, FundPicker, fundChoiceError, fundsParam, type FundChoice } from "../mobile/fund-picker";
import type { Payable } from "../types";

/** Pay all or part of a credit purchase: amount, account, date and which fund(s) pay it. */
export function PayPayableModal({ payable, onClose }: { payable: Pick<Payable, "id" | "partyName" | "remaining"> | null; onClose: () => void }) {
  const { data: accounts } = useAccounts();
  const { data: activeFunds } = useFunds("active");
  const [amount, setAmount] = useState<string | null>(null);
  const [accountId, setAccountId] = useState("");
  const [date, setDate] = useState(isoDate());
  const [raw, setFunds] = useState<FundChoice>(AUTO);
  const account = accountId || accounts?.find((a) => a.kind === "CASH")?.id || accounts?.[0]?.id || "";
  const value = amount ?? (payable ? String(Number(payable.remaining) / 100) : "");
  const funds = resolveFundChoice(raw, value, Object.fromEntries((activeFunds ?? []).map((f) => [f.txnId, BigInt(f.remaining)])));
  const fundError = fundChoiceError(funds, value, activeFunds);
  const tooMuch = !!payable && !!value && Number(value) > 0 && toPaise(value) > BigInt(payable.remaining);
  const m = useMoneyMutation(() => api.post(`/api/v1/payables/${payable!.id}/pay`, { amount: toPaise(value).toString(), date, accountId: account, funds: fundsParam(funds) }));
  return (
    <Modal open={!!payable} onClose={onClose} title={payable ? `Pay ${payable.partyName}` : ""} width="max-w-xl">
      {payable && (
        <div className="space-y-5">
          <p className="text-sm text-muted">Still owed <Amount paise={payable.remaining} className="font-semibold text-ink" />. A part payment is fine.</p>
          <div className="grid gap-4 sm:grid-cols-3">
            <DField label="Amount (₹)" error={tooMuch ? "More than what is owed" : undefined}><DInput inputMode="decimal" value={value} autoFocus onChange={(e) => /^\d*(\.\d{0,2})?$/.test(e.target.value) && setAmount(e.target.value)} /></DField>
            <DField label="Paid with"><DSelect value={account} onChange={(e) => setAccountId(e.target.value)}>{accounts?.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</DSelect></DField>
            <DField label="Date"><DInput type="date" value={date} max={isoDate()} onChange={(e) => e.target.value && setDate(e.target.value)} /></DField>
          </div>
          <FundPicker amount={value} choice={funds} onChange={setFunds} accountId={account} />
          {fundError && <p role="alert" className="text-sm text-danger">{fundError}</p>}
          <div className="flex justify-end gap-2">
            <Button size="sm" variant="ghost" onClick={onClose}>Cancel</Button>
            <Button size="sm" disabled={!value || Number(value) <= 0 || tooMuch || !!fundError || !account || m.isPending}
              onClick={() => m.mutate(undefined as never, { onSuccess: () => { toast("Payment recorded"); setAmount(null); setFunds(AUTO); onClose(); }, onError: (e) => toast(e instanceof ApiError ? e.message : "Failed", { tone: "error" }) })}>Pay now</Button>
          </div>
        </div>
      )}
    </Modal>
  );
}
