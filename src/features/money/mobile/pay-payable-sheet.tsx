"use client";
import { useState } from "react";
import { api, ApiError } from "@/shared/api-client";
import { isoDate } from "@/shared/dates";
import { toPaise } from "@/shared/money";
import { Amount } from "@/ui/mobile/money";
import { toast } from "@/ui/mobile/toast";
import { Button } from "@/ui/primitives/button";
import { Chip } from "@/ui/primitives/chip";
import { AmountInput } from "@/ui/primitives/input";
import { Sheet } from "@/ui/primitives/sheet";
import { resolveFundChoice } from "../fund-choice";
import { useAccounts, useFunds, useMoneyMutation } from "../hooks";
import type { Payable } from "../types";
import { DateChips } from "./date-chips";
import { AUTO, FundPicker, fundChoiceError, fundsParam, type FundChoice } from "./fund-picker";

/** Pay all or part of a credit purchase: amount, account, date and which fund(s) pay it. */
export function PayPayableSheet({ payable, open, onClose }: { payable: Pick<Payable, "id" | "partyName" | "remaining"> | null; open: boolean; onClose: () => void }) {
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
  const done = () => { setAmount(null); setFunds(AUTO); setDate(isoDate()); onClose(); };
  return (
    <Sheet open={open} onClose={onClose} title={payable ? `Pay ${payable.partyName}` : ""}>
      {payable && (
        <div className="space-y-5">
          <p className="text-sm text-muted">Still owed <Amount paise={payable.remaining} className="font-semibold text-ink" /> · a part payment is fine</p>
          <AmountInput value={value} onChange={setAmount} autoFocus />
          {tooMuch && <p role="alert" className="text-sm text-danger">That is more than what is still owed.</p>}
          <FundPicker amount={value} choice={funds} onChange={setFunds} accountId={account} />
          {fundError && <p role="alert" className="text-sm text-danger">{fundError}</p>}
          <div><p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">Paid with</p>
            <div className="flex flex-wrap gap-2">{accounts?.map((a) => <Chip key={a.id} active={account === a.id} onClick={() => setAccountId(a.id)}>{a.name}</Chip>)}</div></div>
          <DateChips value={date} onChange={setDate} />
          <Button full size="lg" disabled={!value || Number(value) <= 0 || tooMuch || !!fundError || !account || m.isPending}
            onClick={() => m.mutate(undefined as never, { onSuccess: () => { toast("Payment recorded"); done(); }, onError: (e) => toast(e instanceof ApiError ? e.message : "Failed", { tone: "error" }) })}>
            Pay now
          </Button>
        </div>
      )}
    </Sheet>
  );
}
