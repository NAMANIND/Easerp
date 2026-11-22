"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRightLeft } from "lucide-react";
import { useAccounts, useMoneyMutation } from "@/features/money/hooks";
import { api, ApiError } from "@/shared/api-client";
import { isoDate } from "@/shared/dates";
import { formatINR, toPaise } from "@/shared/money";
import { useMe } from "@/shared/use-me";
import { Amount } from "@/ui/mobile/money";
import { toast } from "@/ui/mobile/toast";
import { Button } from "@/ui/primitives/button";
import { DField, DInput, DSelect } from "@/ui/desktop/controls";
import { PageHeader, Panel } from "@/ui/desktop/page";

/** Move cash ⇄ bank. A move is not income or expense, so it creates no fund. */
export default function MovePage() {
  const router = useRouter();
  const { data: accounts } = useAccounts();
  const { can } = useMe();
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(isoDate());
  const [note, setNote] = useState("");

  const bank = accounts?.find((a) => a.kind === "BANK");
  const cash = accounts?.find((a) => a.kind === "CASH");
  const fromId = from || bank?.id || accounts?.[0]?.id || "";
  const toId = to && to !== fromId ? to : (fromId === bank?.id ? cash?.id : bank?.id) ?? accounts?.find((a) => a.id !== fromId)?.id ?? "";
  const src = accounts?.find((a) => a.id === fromId);
  const m = useMoneyMutation(() => api.post("/api/v1/transfers", { amount: toPaise(amount).toString(), date, fromAccountId: fromId, toAccountId: toId, note: note.trim() || undefined }));
  const over = !!src && !!amount && Number(amount) > 0 && toPaise(amount) > BigInt(src.balance);
  const valid = !!amount && Number(amount) > 0 && !!fromId && !!toId && fromId !== toId && can("money:transfer");

  return (
    <>
      <PageHeader title="Move cash ⇄ bank" description="Cash taken out of the bank, or cash deposited. It is a move, not new money, so no fund is created." />
      <div className="grid gap-6 lg:grid-cols-3">
        <Panel title="New move" className="lg:col-span-2">
          <form className="space-y-5 p-5" onSubmit={(e) => { e.preventDefault(); if (valid) m.mutate(undefined as never, { onSuccess: () => { toast("Moved"); setAmount(""); setNote(""); router.push("/money"); }, onError: (e2) => toast(e2 instanceof ApiError ? e2.message : "Failed", { tone: "error" }) }); }}>
            {!can("money:transfer") && <p className="rounded-lg bg-surface px-4 py-3 text-sm text-muted">You do not have permission to move money between accounts.</p>}
            <div className="grid items-end gap-3 sm:grid-cols-[1fr_auto_1fr]">
              <DField label="From"><DSelect value={fromId} onChange={(e) => { setFrom(e.target.value); if (e.target.value === toId) setTo(""); }}>{accounts?.map((a) => <option key={a.id} value={a.id}>{a.name} · {formatINR(a.balance)}</option>)}</DSelect></DField>
              <button type="button" aria-label="Swap accounts" onClick={() => { setFrom(toId); setTo(fromId); }} className="grid size-10 place-items-center rounded-lg border border-border text-muted hover:bg-surface hover:text-ink"><ArrowRightLeft size={16} /></button>
              <DField label="To"><DSelect value={toId} onChange={(e) => setTo(e.target.value)}>{accounts?.filter((a) => a.id !== fromId).map((a) => <option key={a.id} value={a.id}>{a.name} · {formatINR(a.balance)}</option>)}</DSelect></DField>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <DField label="Amount (₹)" error={over ? `More than the ${formatINR(src!.balance)} in ${src!.name}` : undefined}><DInput inputMode="decimal" value={amount} autoFocus onChange={(e) => /^\d*(\.\d{0,2})?$/.test(e.target.value) && setAmount(e.target.value)} /></DField>
              <DField label="Date"><DInput type="date" value={date} max={isoDate()} onChange={(e) => e.target.value && setDate(e.target.value)} /></DField>
            </div>
            <DField label="Note (optional)"><DInput value={note} onChange={(e) => setNote(e.target.value)} /></DField>
            <div className="flex justify-end"><Button size="sm" disabled={!valid || m.isPending}>Move {amount && Number(amount) > 0 ? formatINR(toPaise(amount)) : "money"}</Button></div>
          </form>
        </Panel>
        <Panel title="Balances now">
          <ul className="divide-y divide-border">
            {accounts?.map((a) => <li key={a.id} className="flex items-center justify-between px-5 py-3.5 text-sm"><span className="font-medium">{a.name}<span className="ml-2 text-xs text-muted">{a.kind.toLowerCase()}</span></span><Amount paise={a.balance} className="font-semibold" /></li>)}
          </ul>
        </Panel>
      </div>
    </>
  );
}
