"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { AUTO, FundPicker, fundChoiceError, fundsParam, type FundChoice } from "@/features/money/mobile/fund-picker";
import { useAccounts, useFunds } from "@/features/money/hooks";
import { api, ApiError } from "@/shared/api-client";
import { toPaise } from "@/shared/money";
import { Button } from "@/ui/primitives/button";
import { Chip } from "@/ui/primitives/chip";
import { AmountInput, Field, Input } from "@/ui/primitives/input";
import { Sheet } from "@/ui/primitives/sheet";
import { Amount } from "@/ui/mobile/money";
import { toast } from "@/ui/mobile/toast";
import { usePayrollMutation } from "../hooks";
import type { Ledger } from "../types";

type Props = { workerId: string; name: string; open: boolean; onClose: () => void };
const errMsg = (e: unknown) => (e instanceof ApiError ? e.message : "Something went wrong");
const rupeesOf = (p: bigint) => (Number(p) / 100).toString();

/** Account chips for money that leaves the business. Defaults to cash. */
function useAccountChoice() {
  const { data: accounts } = useAccounts();
  const [picked, setPicked] = useState("");
  const account = picked || accounts?.find((a) => a.kind === "CASH")?.id || accounts?.[0]?.id || "";
  const chips = (
    <div>
      <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">Paid with</p>
      <div className="flex flex-wrap gap-2">{accounts?.map((a) => <Chip key={a.id} active={account === a.id} onClick={() => setPicked(a.id)}>{a.name}</Chip>)}</div>
    </div>
  );
  return { account, chips };
}

/** Give an advance: amount, note, how it was paid, and which fund it comes from. */
export function AdvanceSheet({ workerId, name, open, onClose }: Props) {
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [funds, setFunds] = useState<FundChoice>(AUTO);
  const { data: activeFunds } = useFunds("active");
  const { account, chips } = useAccountChoice();
  const fundError = fundChoiceError(funds, amount, activeFunds);
  const m = usePayrollMutation(() => api.post(`/api/v1/workers/${workerId}/advances`, { amount: toPaise(amount).toString(), note: note || undefined, accountId: account || undefined, funds: fundsParam(funds) }));
  return (
    <Sheet open={open} onClose={onClose} title={`Advance to ${name}`}>
      <div className="space-y-5">
        <AmountInput value={amount} onChange={setAmount} autoFocus />
        <Field label="Note (optional)"><Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. asked for money today" /></Field>
        <FundPicker amount={amount} choice={funds} onChange={setFunds} accountId={account} />
        {fundError && <p role="alert" className="text-sm text-danger">{fundError}</p>}
        {chips}
        <p className="text-xs text-muted">It is taken off the next payout automatically.</p>
        <Button full size="lg" disabled={!amount || Number(amount) <= 0 || !!fundError || m.isPending}
          onClick={() => m.mutate(undefined as never, { onSuccess: () => { toast("Advance recorded"); setAmount(""); setNote(""); setFunds(AUTO); onClose(); }, onError: (e) => toast(errMsg(e), { tone: "error" }) })}>
          Give advance
        </Button>
      </div>
    </Sheet>
  );
}

const KINDS = [["FESTIVAL", "Festival"], ["PERFORMANCE", "Performance"], ["ATTENDANCE", "Attendance"], ["OTHER", "Other"]] as const;

/** Add a bonus. By default it joins the balance and is paid with the next payout; "Pay it now" also hands it over with a slip. */
export function BonusSheet({ workerId, name, open, onClose }: Props) {
  const [amount, setAmount] = useState("");
  const [kind, setKind] = useState<(typeof KINDS)[number][0]>("FESTIVAL");
  const [payNow, setPayNow] = useState(false);
  const [funds, setFunds] = useState<FundChoice>(AUTO);
  const { data: activeFunds } = useFunds("active");
  const { account, chips } = useAccountChoice();
  const fundError = payNow ? fundChoiceError(funds, amount, activeFunds) : null;
  const m = usePayrollMutation(() => api.post<{ payout?: { slipNo: string } }>(`/api/v1/workers/${workerId}/bonuses`, {
    amount: toPaise(amount).toString(), bonusKind: kind,
    ...(payNow ? { payNow: true, accountId: account || undefined, funds: fundsParam(funds) } : {}),
  }));
  return (
    <Sheet open={open} onClose={onClose} title={`Bonus for ${name}`}>
      <div className="space-y-5">
        <AmountInput value={amount} onChange={setAmount} autoFocus />
        <div className="flex flex-wrap gap-2">{KINDS.map(([v, l]) => <Chip key={v} active={kind === v} onClick={() => setKind(v)}>{l}</Chip>)}</div>
        <label className="flex items-center justify-between rounded-xl border border-border px-4 py-3">
          <span><span className="block font-medium">Pay it now</span><span className="block text-xs text-muted">{payNow ? "Hand it over today. A pay slip is made and the balance stays the same." : "Off: it waits and is paid with the next payout."}</span></span>
          <input type="checkbox" checked={payNow} onChange={(e) => setPayNow(e.target.checked)} className="size-5 accent-[var(--color-brand)]" />
        </label>
        {payNow && (
          <>
            <FundPicker amount={amount} choice={funds} onChange={setFunds} accountId={account} />
            {fundError && <p role="alert" className="text-sm text-danger">{fundError}</p>}
            {chips}
          </>
        )}
        <Button full size="lg" disabled={!amount || Number(amount) <= 0 || !!fundError || m.isPending}
          onClick={() => m.mutate(undefined as never, { onSuccess: (r) => { toast(r?.payout ? `Bonus paid · slip ${r.payout.slipNo}` : "Bonus added"); setAmount(""); setPayNow(false); setFunds(AUTO); onClose(); }, onError: (e) => toast(errMsg(e), { tone: "error" }) })}>
          {payNow ? "Add and pay bonus" : "Add bonus"}
        </Button>
      </div>
    </Sheet>
  );
}

/** Correction: add to or reduce the balance. A reason is required. */
export function CorrectionSheet({ workerId, name, open, onClose }: Props) {
  const [amount, setAmount] = useState("");
  const [dir, setDir] = useState<"add" | "reduce">("add");
  const [reason, setReason] = useState("");
  const m = usePayrollMutation(() => api.post(`/api/v1/workers/${workerId}/corrections`, { amount: ((dir === "reduce" ? -1n : 1n) * toPaise(amount)).toString(), reason }));
  return (
    <Sheet open={open} onClose={onClose} title={`Correction for ${name}`}>
      <div className="space-y-5">
        <div className="flex gap-2"><Chip active={dir === "add"} onClick={() => setDir("add")}>Owe more</Chip><Chip active={dir === "reduce"} onClick={() => setDir("reduce")}>Owe less</Chip></div>
        <AmountInput value={amount} onChange={setAmount} autoFocus />
        <Field label="Reason (required)"><Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Why is this needed?" /></Field>
        <Button full size="lg" disabled={!amount || Number(amount) <= 0 || reason.trim().length < 3 || m.isPending}
          onClick={() => m.mutate(undefined as never, { onSuccess: () => { toast("Correction added"); setAmount(""); setReason(""); onClose(); }, onError: (e) => toast(errMsg(e), { tone: "error" }) })}>
          Add correction
        </Button>
      </div>
    </Sheet>
  );
}

/** The worker handed advance money back. Records it in the statement; no money entry is created. */
export function CashReturnedSheet({ workerId, name, open, onClose }: Props) {
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const m = usePayrollMutation(() => api.post(`/api/v1/workers/${workerId}/cash-returned`, { amount: toPaise(amount).toString(), note: note || undefined }));
  return (
    <Sheet open={open} onClose={onClose} title={`Cash returned by ${name}`}>
      <div className="space-y-5">
        <AmountInput value={amount} onChange={setAmount} autoFocus />
        <Field label="Note (optional)"><Input value={note} onChange={(e) => setNote(e.target.value)} /></Field>
        <Button full size="lg" disabled={!amount || Number(amount) <= 0 || m.isPending}
          onClick={() => m.mutate(undefined as never, { onSuccess: () => { toast("Recorded"); setAmount(""); setNote(""); onClose(); }, onError: (e) => toast(errMsg(e), { tone: "error" }) })}>
          Save
        </Button>
      </div>
    </Sheet>
  );
}

const MODES = [["CASH", "Cash"], ["UPI", "UPI"], ["BANK", "Bank"]] as const;

/** Pay out: what's due, the full balance, or a custom amount. Pick the fund, then see the pay slip. */
export function PayoutSheet({ workerId, name, open, onClose, summary }: Props & { summary?: Ledger["summary"] }) {
  const router = useRouter();
  const [choice, setChoice] = useState<"due" | "full" | "custom">("due");
  const [custom, setCustom] = useState("");
  const [mode, setMode] = useState<(typeof MODES)[number][0]>("CASH");
  const [funds, setFunds] = useState<FundChoice>(AUTO);
  const { data: activeFunds } = useFunds("active");
  const { account, chips } = useAccountChoice();
  const due = BigInt(summary?.suggested.due ?? "0");
  const full = BigInt(summary?.suggested.full ?? "0");
  const amount = choice === "custom" ? custom : choice === "due" ? rupeesOf(due) : rupeesOf(full);
  const fundError = fundChoiceError(funds, amount, activeFunds);
  const m = usePayrollMutation(() =>
    api.post<{ payout: { id: string; slipNo: string } }>(`/api/v1/workers/${workerId}/payouts`, {
      mode: choice, payMode: mode, accountId: account || undefined, funds: fundsParam(funds), ...(choice === "custom" ? { amount: toPaise(custom).toString() } : {}),
    }),
  );
  const options = [
    { id: "due" as const, label: "Pay what's due", value: due },
    { id: "full" as const, label: "Pay full balance (incl. upcoming days)", value: full },
  ];
  const disabled = m.isPending || !!fundError || (choice === "custom" ? !custom || Number(custom) <= 0 : choice === "due" ? due <= 0n : full <= 0n);

  return (
    <Sheet open={open} onClose={onClose} title={`Pay ${name}`}>
      <div className="space-y-5">
        <div className="space-y-2">
          {options.map((o) => (
            <button key={o.id} onClick={() => setChoice(o.id)} aria-pressed={choice === o.id}
              className={`flex w-full items-center justify-between gap-3 rounded-xl border p-4 text-left ${choice === o.id ? "border-brand bg-brand-soft" : "border-border"}`}>
              <span className="font-medium">{o.label}</span><Amount paise={o.value} className="text-lg font-semibold" />
            </button>
          ))}
          <button onClick={() => setChoice("custom")} aria-pressed={choice === "custom"} className={`w-full rounded-xl border p-4 text-left ${choice === "custom" ? "border-brand bg-brand-soft" : "border-border"}`}>
            <span className="font-medium">Custom amount</span>
            <span className="block text-xs text-muted">Part payment is fine. The rest stays on the balance.</span>
          </button>
          {choice === "custom" && <AmountInput value={custom} onChange={setCustom} autoFocus />}
        </div>
        <FundPicker amount={amount} choice={funds} onChange={setFunds} accountId={account} />
        {fundError && <p role="alert" className="text-sm text-danger">{fundError}</p>}
        <div className="flex gap-2">{MODES.map(([v, l]) => <Chip key={v} active={mode === v} onClick={() => setMode(v)}>{l}</Chip>)}</div>
        {chips}
        <Button full size="lg" disabled={disabled}
          onClick={() => m.mutate(undefined as never, {
            onSuccess: (r) => { toast(`Paid · slip ${r.payout.slipNo}`); onClose(); router.push(`/payroll/slips/${r.payout.id}`); },
            onError: (e) => toast(errMsg(e), { tone: "error" }),
          })}>
          Pay now
        </Button>
      </div>
    </Sheet>
  );
}

/** Ask for a reason, then void a ledger entry. */
export function VoidSheet({ entryId, open, onClose }: { entryId: string | null; open: boolean; onClose: () => void }) {
  const [reason, setReason] = useState("");
  const m = usePayrollMutation(() => api.post(`/api/v1/payroll/ledger/${entryId}/void`, { reason }));
  return (
    <Sheet open={open} onClose={onClose} title="Delete this entry">
      <div className="space-y-5">
        <p className="text-sm text-muted">It stays visible, struck through, and no longer counts toward the balance.</p>
        <Field label="Reason"><Input value={reason} onChange={(e) => setReason(e.target.value)} autoFocus /></Field>
        <Button full variant="danger" size="lg" disabled={reason.trim().length < 3 || m.isPending}
          onClick={() => m.mutate(undefined as never, { onSuccess: () => { toast("Deleted"); setReason(""); onClose(); }, onError: (e) => toast(errMsg(e), { tone: "error" }) })}>
          Delete entry
        </Button>
      </div>
    </Sheet>
  );
}
