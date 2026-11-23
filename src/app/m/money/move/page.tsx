"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowDownUp } from "lucide-react";
import { DateChips } from "@/features/money/mobile/date-chips";
import { useAccounts, useMoneyMutation } from "@/features/money/hooks";
import { api, ApiError } from "@/shared/api-client";
import { isoDate } from "@/shared/dates";
import { formatINR, toPaise } from "@/shared/money";
import { useMe } from "@/shared/use-me";
import { cn } from "@/ui/cn";
import { AppBar } from "@/ui/mobile/app-bar";
import { toast } from "@/ui/mobile/toast";
import { Button } from "@/ui/primitives/button";
import { AmountInput, Input } from "@/ui/primitives/input";

/** Move cash ⇄ bank. It is a move, not new money, so no fund is created. */
export default function MovePage() {
  const router = useRouter();
  const { data: accounts } = useAccounts();
  const { can } = useMe();
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(isoDate());
  const [note, setNote] = useState("");

  // Sensible default: the usual job is taking cash out of the bank.
  const bank = accounts?.find((a) => a.kind === "BANK");
  const cash = accounts?.find((a) => a.kind === "CASH");
  const fromId = from || bank?.id || accounts?.[0]?.id || "";
  const toId = to && to !== fromId ? to : (fromId === bank?.id ? cash?.id : bank?.id) ?? accounts?.find((a) => a.id !== fromId)?.id ?? "";
  const src = accounts?.find((a) => a.id === fromId);
  const m = useMoneyMutation(() => api.post("/api/v1/transfers", { amount: toPaise(amount).toString(), date, fromAccountId: fromId, toAccountId: toId, note: note.trim() || undefined }));
  const over = !!src && !!amount && Number(amount) > 0 && toPaise(amount) > BigInt(src.balance);
  const valid = !!amount && Number(amount) > 0 && !!fromId && !!toId && fromId !== toId;

  const picker = (label: string, value: string, set: (v: string) => void, exclude?: string) => (
    <div>
      <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">{label}</p>
      <div className="grid gap-2">
        {accounts?.filter((a) => a.id !== exclude).map((a) => (
          <button key={a.id} onClick={() => set(a.id)} aria-pressed={value === a.id}
            className={cn("flex items-center justify-between rounded-xl border p-4 text-left transition", value === a.id ? "border-brand bg-brand-soft" : "border-border")}>
            <span className="font-medium">{a.name}</span><span className="text-sm text-muted">{formatINR(a.balance)}</span>
          </button>
        ))}
      </div>
    </div>
  );

  return (
    <>
      <AppBar back title="Move cash ⇄ bank" />
      <main className="space-y-5 px-4 pb-40 pt-2">
        {!can("money:transfer") && <p className="rounded-xl bg-surface px-4 py-3 text-sm text-muted">You do not have permission to move money between accounts.</p>}
        {picker("From", fromId, (v) => { setFrom(v); if (v === toId) setTo(""); })}
        <div className="flex justify-center"><button aria-label="Swap accounts" onClick={() => { setFrom(toId); setTo(fromId); }} className="grid size-11 place-items-center rounded-full border border-border text-brand transition active:scale-90"><ArrowDownUp size={20} /></button></div>
        {picker("To", toId, setTo, fromId)}
        <AmountInput value={amount} onChange={setAmount} />
        {over && <p role="status" className="text-sm text-warning">That is more than the {formatINR(src!.balance)} in {src!.name}.</p>}
        <DateChips value={date} onChange={setDate} />
        <Input placeholder="Note (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
      </main>
      <div className="fixed inset-x-0 bottom-0 z-40 mx-auto max-w-md space-y-2 border-t border-border bg-bg/95 px-4 pb-[calc(env(safe-area-inset-bottom)+0.875rem)] pt-3 backdrop-blur">
        <p className="text-center text-xs text-muted">A move is not income or expense, and creates no fund.</p>
        <Button full size="lg" disabled={!valid || !can("money:transfer") || m.isPending}
          onClick={() => m.mutate(undefined as never, { onSuccess: () => { toast("Moved"); router.back(); }, onError: (e) => toast(e instanceof ApiError ? e.message : "Failed", { tone: "error" }) })}>
          Move {amount && Number(amount) > 0 ? formatINR(toPaise(amount)) : "money"}
        </Button>
      </div>
    </>
  );
}
