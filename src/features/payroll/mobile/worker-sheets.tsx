"use client";
import { useState } from "react";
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

/** Give an advance. */
export function AdvanceSheet({ workerId, name, open, onClose }: Props) {
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const m = usePayrollMutation(() => api.post(`/api/v1/workers/${workerId}/advances`, { amount: toPaise(amount).toString(), note: note || undefined }));
  return (
    <Sheet open={open} onClose={onClose} title={`Advance to ${name}`}>
      <div className="space-y-5">
        <AmountInput value={amount} onChange={setAmount} autoFocus />
        <Field label="Note (optional)"><Input value={note} onChange={(e) => setNote(e.target.value)} /></Field>
        <Button full size="lg" disabled={!amount || Number(amount) <= 0 || m.isPending}
          onClick={() => m.mutate(undefined as never, { onSuccess: () => { toast("Advance recorded"); setAmount(""); setNote(""); onClose(); }, onError: (e) => toast(errMsg(e), { tone: "error" }) })}>
          Give advance
        </Button>
      </div>
    </Sheet>
  );
}

const KINDS = [["FESTIVAL", "Festival"], ["PERFORMANCE", "Performance"], ["ATTENDANCE", "Attendance"], ["OTHER", "Other"]] as const;

/** Add a bonus. */
export function BonusSheet({ workerId, name, open, onClose }: Props) {
  const [amount, setAmount] = useState("");
  const [kind, setKind] = useState<(typeof KINDS)[number][0]>("FESTIVAL");
  const m = usePayrollMutation(() => api.post(`/api/v1/workers/${workerId}/bonuses`, { amount: toPaise(amount).toString(), bonusKind: kind }));
  return (
    <Sheet open={open} onClose={onClose} title={`Bonus for ${name}`}>
      <div className="space-y-5">
        <AmountInput value={amount} onChange={setAmount} autoFocus />
        <div className="flex flex-wrap gap-2">{KINDS.map(([v, l]) => <Chip key={v} active={kind === v} onClick={() => setKind(v)}>{l}</Chip>)}</div>
        <Button full size="lg" disabled={!amount || Number(amount) <= 0 || m.isPending}
          onClick={() => m.mutate(undefined as never, { onSuccess: () => { toast("Bonus added"); setAmount(""); onClose(); }, onError: (e) => toast(errMsg(e), { tone: "error" }) })}>
          Add bonus
        </Button>
      </div>
    </Sheet>
  );
}

const MODES = [["CASH", "Cash"], ["UPI", "UPI"], ["BANK", "Bank"]] as const;

/** Pay out: what's due, the full balance, or a custom amount. */
export function PayoutSheet({ workerId, name, open, onClose, summary }: Props & { summary?: Ledger["summary"] }) {
  const [choice, setChoice] = useState<"due" | "full" | "custom">("due");
  const [custom, setCustom] = useState("");
  const [mode, setMode] = useState<(typeof MODES)[number][0]>("CASH");
  const due = BigInt(summary?.suggested.due ?? "0");
  const full = BigInt(summary?.suggested.full ?? "0");
  const m = usePayrollMutation(() =>
    api.post<{ slip?: { slipNo: string } }>(`/api/v1/workers/${workerId}/payouts`, {
      mode: choice, payMode: mode, ...(choice === "custom" ? { amount: toPaise(custom).toString() } : {}),
    }),
  );
  const options = [
    { id: "due" as const, label: "Pay what's due", value: due },
    { id: "full" as const, label: "Pay full balance", value: full },
  ];
  const disabled = m.isPending || (choice === "custom" ? !custom || Number(custom) <= 0 : choice === "due" ? due <= 0n : full <= 0n);

  return (
    <Sheet open={open} onClose={onClose} title={`Pay ${name}`}>
      <div className="space-y-5">
        <div className="space-y-2">
          {options.map((o) => (
            <button key={o.id} onClick={() => setChoice(o.id)} aria-pressed={choice === o.id}
              className={`flex w-full items-center justify-between rounded-xl border p-4 text-left ${choice === o.id ? "border-brand bg-brand-soft" : "border-border"}`}>
              <span className="font-medium">{o.label}</span><Amount paise={o.value} className="text-lg font-semibold" />
            </button>
          ))}
          <button onClick={() => setChoice("custom")} aria-pressed={choice === "custom"} className={`w-full rounded-xl border p-4 text-left ${choice === "custom" ? "border-brand bg-brand-soft" : "border-border"}`}>
            <span className="font-medium">Custom amount</span>
          </button>
          {choice === "custom" && <AmountInput value={custom} onChange={setCustom} autoFocus />}
        </div>
        <div className="flex gap-2">{MODES.map(([v, l]) => <Chip key={v} active={mode === v} onClick={() => setMode(v)}>{l}</Chip>)}</div>
        <Button full size="lg" disabled={disabled}
          onClick={() => m.mutate(undefined as never, { onSuccess: (r) => { toast(`Paid${r?.slip ? ` · slip ${r.slip.slipNo}` : ""}`); onClose(); }, onError: (e) => toast(errMsg(e), { tone: "error" }) })}>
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
    <Sheet open={open} onClose={onClose} title="Void this entry">
      <div className="space-y-5">
        <p className="text-sm text-muted">It stays visible, struck through, and no longer counts toward the balance.</p>
        <Field label="Reason"><Input value={reason} onChange={(e) => setReason(e.target.value)} autoFocus /></Field>
        <Button full variant="danger" size="lg" disabled={reason.trim().length < 3 || m.isPending}
          onClick={() => m.mutate(undefined as never, { onSuccess: () => { toast("Voided"); setReason(""); onClose(); }, onError: (e) => toast(errMsg(e), { tone: "error" }) })}>
          Void entry
        </Button>
      </div>
    </Sheet>
  );
}
