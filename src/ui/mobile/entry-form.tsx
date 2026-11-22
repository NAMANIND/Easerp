"use client";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { PiggyBank } from "lucide-react";
import { submitEntry, type EntryInput } from "@/features/entry/submit";
import { useCustomers } from "@/features/billing/hooks";
import { AUTO, FundPicker, fundChoiceError, fundsParam, type FundChoice } from "@/features/money/mobile/fund-picker";
import { useAccounts, useCategories, useContracts, useFunds } from "@/features/money/hooks";
import { FUND_TYPES } from "@/features/money/types";
import { useSites, useWorkers } from "@/features/payroll/hooks";
import { api, ApiError } from "@/shared/api-client";
import { addDays, isoDate } from "@/shared/dates";
import { cn } from "../cn";
import { Button } from "../primitives/button";
import { Chip } from "../primitives/chip";
import { AmountInput, Input } from "../primitives/input";
import { Amount } from "./money";
import { toast } from "./toast";

type Tab = "out" | "in";
type OutMode = "EXPENSE" | "WORKER";
type WorkerAct = "ADVANCE" | "WAGES";

const Label = ({ children }: { children: React.ReactNode }) => <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">{children}</p>;

/** Today / Yesterday / pick a date. */
function DateChips({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const today = isoDate();
  const yesterday = addDays(today, -1);
  const other = value !== today && value !== yesterday;
  return (
    <div><Label>Date</Label>
      <div className="flex flex-wrap items-center gap-2">
        <Chip active={value === today} onClick={() => onChange(today)}>Today</Chip>
        <Chip active={value === yesterday} onClick={() => onChange(yesterday)}>Yesterday</Chip>
        <label className={cn("relative inline-flex h-10 items-center rounded-full border px-4 text-sm font-medium", other ? "border-brand bg-brand-soft text-brand" : "border-border")}>
          {other ? value : "Other…"}
          <input type="date" max={today} value={value} onChange={(e) => e.target.value && onChange(e.target.value)} className="absolute inset-0 opacity-0" aria-label="Pick a date" />
        </label>
      </div>
    </div>
  );
}

/** The New entry form: Money out / Money in. Amount first, one tap on a chip, Save always visible. */
export function EntryForm({ onDone }: { onDone: () => void }) {
  const qc = useQueryClient();
  const { data: accounts } = useAccounts();
  const { data: categories } = useCategories();
  const { data: sites } = useSites();
  const { data: contracts } = useContracts();
  const { data: activeFunds } = useFunds("active");
  const [tab, setTab] = useState<Tab>("out");
  const [outMode, setOutMode] = useState<OutMode>("EXPENSE");
  const [act, setAct] = useState<WorkerAct>("ADVANCE");
  const [amount, setAmount] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [party, setParty] = useState("");
  const [accountId, setAccountId] = useState("");
  const [payLater, setPayLater] = useState(false);
  const [fundType, setFundType] = useState<string>("PROJECT_ADVANCE");
  const [workerId, setWorkerId] = useState("");
  const [customerId, setCustomerId] = useState("");
  const [q, setQ] = useState("");
  const [date, setDate] = useState(isoDate());
  const [siteId, setSiteId] = useState("");
  const [note, setNote] = useState("");
  const [reference, setReference] = useState("");
  const [funds, setFunds] = useState<FundChoice>(AUTO);
  const [fundName, setFundName] = useState("");
  const [contractId, setContractId] = useState("");
  const [newContract, setNewContract] = useState("");
  const [addingContract, setAddingContract] = useState(false);
  const [busy, setBusy] = useState(false);

  const { data: workers } = useWorkers({ q: outMode === "WORKER" ? q : "", filter: "all" });
  const { data: customers } = useCustomers({ q: tab === "in" && fundType === "CUSTOMER_PAYMENT" ? q : "", filter: "" });
  const account = accountId || accounts?.find((a) => a.kind === "CASH")?.id || accounts?.[0]?.id || "";
  const worker = workers?.find((w) => w.id === workerId);
  const isCustomer = tab === "in" && fundType === "CUSTOMER_PAYMENT";
  const contractName = contracts?.find((c) => c.id === contractId)?.name;
  const nextInstalment = contractId ? `Instalment ${(activeFunds?.filter((f) => f.contract?.id === contractId).length ?? 0) + 1}` : "";
  const spendsFromFunds = tab === "out" && !(outMode === "EXPENSE" && payLater);
  const fundError = spendsFromFunds ? fundChoiceError(funds, amount, activeFunds) : null;

  function build(): EntryInput | null {
    const common = { date, note: note || undefined };
    const tag = { contractId: contractId || undefined, newContract: newContract || undefined };
    if (tab === "out" && outMode === "EXPENSE") return { kind: "EXPENSE", amount, categoryId: categoryId || undefined, paidTo: party || undefined, accountId: account, siteId: siteId || undefined, payLater, funds: fundsParam(funds), ...common };
    if (tab === "out") return workerId ? { kind: act === "ADVANCE" ? "WORKER_ADVANCE" : "WORKER_WAGES", workerId, amount, accountId: account, funds: fundsParam(funds), ...common } : null;
    if (isCustomer) return customerId ? { kind: "CUSTOMER_PAYMENT", customerId, amount, mode: accounts?.find((a) => a.id === account)?.kind === "BANK" ? "BANK" : "CASH", accountId: account, reference: reference || undefined, ...tag, ...common } : null;
    return { kind: "MONEY_IN", amount, fundType, from: party || undefined, accountId: account, reference: reference || undefined, fundName: fundName || undefined, ...tag, ...common };
  }
  const entry = build();
  const valid = !!entry && Number(amount) > 0 && !fundError;

  async function save(another: boolean) {
    if (!entry) return;
    setBusy(true);
    try {
      const { undoTxnId } = await submitEntry(entry);
      await qc.invalidateQueries();
      const msg = tab === "in" ? "Saved as a new fund" : "Saved";
      toast(msg, undoTxnId ? { action: { label: "Undo", run: async () => { await api.post(`/api/v1/txns/${undoTxnId}/void`, { reason: "Undone right after saving" }); await qc.invalidateQueries(); toast("Entry removed"); } } } : {});
      if (another) { setAmount(""); setParty(""); setNote(""); setReference(""); setFundName(""); setFunds(AUTO); setBusy(false); } else onDone();
    } catch (e) {
      toast(e instanceof ApiError ? e.message : "Could not save", { tone: "error" });
      setBusy(false);
    }
  }

  const accountChips = (
    <div><Label>{tab === "in" ? "Received in" : "Paid with"}</Label>
      <div className="flex flex-wrap gap-2">{accounts?.map((a) => <Chip key={a.id} active={account === a.id} onClick={() => setAccountId(a.id)}>{a.name}</Chip>)}</div></div>
  );

  return (
    <div className="space-y-6">
      <div role="tablist" className="grid grid-cols-2 rounded-xl bg-surface p-1">
        {(["out", "in"] as const).map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} onClick={() => { setTab(t); setQ(""); setFunds(AUTO); }}
            className={cn("h-11 rounded-lg text-base font-semibold transition", tab === t ? "bg-bg shadow-sm" : "text-muted")}>
            {t === "out" ? "Money out" : "Money in"}
          </button>
        ))}
      </div>

      <AmountInput value={amount} onChange={setAmount} autoFocus />

      {tab === "out" && (
        <>
          <div className="flex gap-2">
            <Chip active={outMode === "EXPENSE"} onClick={() => setOutMode("EXPENSE")}>Expense</Chip>
            <Chip active={outMode === "WORKER"} onClick={() => setOutMode("WORKER")}>Worker pay</Chip>
          </div>

          {outMode === "EXPENSE" ? (
            <>
              <div><Label>What for</Label>
                <div className="flex flex-wrap gap-2">{categories?.filter((c) => !c.isSystem).map((c) => <Chip key={c.id} active={categoryId === c.id} onClick={() => setCategoryId(categoryId === c.id ? "" : c.id)}>{c.name}</Chip>)}</div></div>
              <Input placeholder="Paid to (optional)" value={party} onChange={(e) => setParty(e.target.value)} />
              <label className="flex items-center justify-between rounded-xl border border-border px-4 py-3">
                <span><span className="block font-medium">Pay later (credit)</span><span className="block text-xs text-muted">Bought on credit. No fund is used until you pay.</span></span>
                <input type="checkbox" checked={payLater} onChange={(e) => setPayLater(e.target.checked)} className="size-5 accent-[var(--color-brand)]" />
              </label>
            </>
          ) : (
            <>
              <div className="flex gap-2"><Chip active={act === "ADVANCE"} onClick={() => setAct("ADVANCE")}>Give advance</Chip><Chip active={act === "WAGES"} onClick={() => setAct("WAGES")}>Pay wages</Chip></div>
              <Input placeholder="Search worker" value={q} onChange={(e) => setQ(e.target.value)} />
              <div className="max-h-44 divide-y divide-border overflow-y-auto rounded-xl border border-border">
                {workers?.slice(0, 20).map((w) => (
                  <button key={w.id} onClick={() => { setWorkerId(w.id); if (act === "WAGES" && BigInt(w.toPayNow) > 0n) setAmount((Number(w.toPayNow) / 100).toString()); }}
                    className={cn("flex w-full items-center justify-between px-4 py-3 text-left", workerId === w.id && "bg-brand-soft")}>
                    <span className="font-medium">{w.name}</span><span className="text-sm text-muted">owed <Amount paise={w.toPayNow} /></span>
                  </button>
                ))}
              </div>
              {act === "WAGES" && worker && <p className="text-sm text-muted">Wages can&apos;t be more than <Amount paise={worker.balance} className="font-semibold text-ink" />.</p>}
            </>
          )}

          {spendsFromFunds && <FundPicker amount={amount} choice={funds} onChange={setFunds} />}
          {fundError && <p role="alert" className="text-sm text-danger">{fundError}</p>}
          {!(outMode === "EXPENSE" && payLater) && accountChips}
          <DateChips value={date} onChange={setDate} />
          {outMode === "EXPENSE" && sites && sites.length > 0 && (
            <div><Label>Site (optional)</Label><div className="flex flex-wrap gap-2">{sites.map((s) => <Chip key={s.id} active={siteId === s.id} onClick={() => setSiteId(siteId === s.id ? "" : s.id)}>{s.name}</Chip>)}</div></div>
          )}
          <Input placeholder="Note (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
        </>
      )}

      {tab === "in" && (
        <>
          <div><Label>Type</Label>
            <div className="flex flex-wrap gap-2">{FUND_TYPES.map(([v, l]) => <Chip key={v} active={fundType === v} onClick={() => { setFundType(v); setQ(""); }}>{l}</Chip>)}</div></div>
          {isCustomer ? (
            <>
              <Input placeholder="Search customer" value={q} onChange={(e) => setQ(e.target.value)} />
              <div className="max-h-44 divide-y divide-border overflow-y-auto rounded-xl border border-border">
                {customers?.slice(0, 20).map((c) => (
                  <button key={c.id} onClick={() => setCustomerId(c.id)} className={cn("flex w-full items-center justify-between px-4 py-3 text-left", customerId === c.id && "bg-brand-soft")}>
                    <span className="font-medium">{c.name}</span><span className="text-sm text-muted">due <Amount paise={c.balance} /></span>
                  </button>
                ))}
              </div>
              <p className="text-sm text-muted">Applied to their oldest dues first.</p>
            </>
          ) : <Input placeholder="From whom (optional)" value={party} onChange={(e) => setParty(e.target.value)} />}

          <div className="space-y-4 rounded-2xl border border-brand/30 bg-brand-soft/50 p-4">
            <div className="flex items-start gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand text-brand-ink"><PiggyBank size={20} /></span>
              <div><p className="font-semibold">This becomes a fund</p><p className="text-sm text-muted">You spend from it later and can see where every rupee went. Name it and tag a contract if it belongs to one job.</p></div>
            </div>
            {!isCustomer && <Input placeholder={nextInstalment ? `Fund name (default: ${nextInstalment})` : "Fund name (optional)"} value={fundName} onChange={(e) => setFundName(e.target.value)} />}
            <div><Label>Contract / project (optional)</Label>
              <div className="flex flex-wrap gap-2">
                {contracts?.map((c) => <Chip key={c.id} active={contractId === c.id} onClick={() => { setContractId(contractId === c.id ? "" : c.id); setNewContract(""); setAddingContract(false); }}>{c.name}</Chip>)}
                <Chip active={addingContract} onClick={() => { setAddingContract(!addingContract); setContractId(""); setNewContract(""); }}>+ New contract</Chip>
              </div>
              {addingContract && <Input className="mt-2" placeholder="New contract name" value={newContract} onChange={(e) => setNewContract(e.target.value)} autoFocus />}
              {contractName && <p className="mt-2 text-xs text-muted">Tagged to <b>{contractName}</b></p>}
            </div>
          </div>

          {accountChips}
          <DateChips value={date} onChange={setDate} />
          <Input placeholder="Reference: cheque no. or UTR (optional)" value={reference} onChange={(e) => setReference(e.target.value)} />
          <Input placeholder="Note (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
        </>
      )}

      <div className="sticky -bottom-5 -mx-5 -mb-5 space-y-2 border-t border-border bg-bg px-5 pb-5 pt-3">
        <Button full size="lg" disabled={!valid || busy} onClick={() => save(false)}>{busy ? "Saving…" : tab === "in" ? "Save as fund" : "Save"}</Button>
        <button disabled={!valid || busy} onClick={() => save(true)} className="w-full py-2 text-sm font-semibold text-brand disabled:opacity-40">Save and add another</button>
      </div>
    </div>
  );
}
