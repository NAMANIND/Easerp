"use client";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { PiggyBank } from "lucide-react";
import { submitEntry, type EntryInput } from "@/features/entry/submit";
import { CustomerPicker } from "@/features/billing/mobile/customer-picker";
import { DateChips } from "@/features/money/mobile/date-chips";
import { resolveFundChoice } from "@/features/money/fund-choice";
import { AUTO, FundPicker, fundChoiceError, fundsParam, type FundChoice } from "@/features/money/mobile/fund-picker";
import { CategoryPicker, ContractPicker, SitePicker, WorkerPicker } from "@/features/money/mobile/pickers";
import { PaidWith, planPayment } from "@/features/money/mobile/paid-with";
import { legsParam } from "@/features/money/legs";
import { useAccounts, useContracts, useFunds } from "@/features/money/hooks";
import { FUND_TYPES } from "@/features/money/types";
import { useWorkers } from "@/features/payroll/hooks";
import { PhotoField } from "@/features/uploads/photo-field";
import { useSites } from "@/features/payroll/hooks";
import { api, ApiError } from "@/shared/api-client";
import { isoDate } from "@/shared/dates";
import { toPaise } from "@/shared/money";
import { entryAbilities } from "@/shared/access";
import { useMe } from "@/shared/use-me";
import { cn } from "../cn";
import { Button } from "../primitives/button";
import { Chip } from "../primitives/chip";
import { AmountInput, Input } from "../primitives/input";
import { Amount } from "./money";
import { toast } from "./toast";

type Tab = "out" | "in";
type OutMode = "EXPENSE" | "WORKER";
type WorkerAct = "ADVANCE" | "WAGES" | "BONUS";
const BONUS_KINDS = [["FESTIVAL", "Festival"], ["PERFORMANCE", "Performance"], ["ATTENDANCE", "Attendance"], ["OTHER", "Other"]] as const;

const Label = ({ children }: { children: React.ReactNode }) => <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">{children}</p>;

/** The New entry form: Money out / Money in. Amount first, one tap on a chip, Save always visible. */
export function EntryForm({ onDone, initialFundTxnId }: { onDone: () => void; initialFundTxnId?: string }) {
  const qc = useQueryClient();
  const { data: me, can } = useMe();
  const ab = entryAbilities(can);
  const { data: accounts } = useAccounts();
  const { data: contracts } = useContracts();
  const { data: activeFunds } = useFunds("active");
  // What is offered follows what this person is allowed to do; until they choose, the first thing they can do is used.
  const [chosenTab, setTab] = useState<Tab | null>(null);
  const tab: Tab = chosenTab ?? (ab.out || !ab.in ? "out" : "in");
  const [chosenOut, setOutMode] = useState<OutMode | null>(null);
  const outMode: OutMode = chosenOut ?? (ab.expense || !ab.workerPay ? "EXPENSE" : "WORKER");
  const [chosenAct, setAct] = useState<WorkerAct | null>(null);
  const act: WorkerAct = chosenAct ?? (ab.advance || !ab.wages ? "ADVANCE" : "WAGES");
  const [bonusKind, setBonusKind] = useState<(typeof BONUS_KINDS)[number][0]>("OTHER");
  const [amount, setAmount] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [party, setParty] = useState("");
  const [accountId, setAccountId] = useState("");
  /** Accounts an expense is paid from (Auto / General): one tapped = the whole amount, several = an amount each. */
  const [acctTyped, setAcctTyped] = useState<Record<string, string>>({});
  const [payLater, setPayLater] = useState(false);
  const [chosenFund, setFundType] = useState<string | null>(null);
  const fundType = chosenFund ?? (ab.fundIn || !ab.customerPayment ? "PROJECT_ADVANCE" : "CUSTOMER_PAYMENT");
  const [workerId, setWorkerId] = useState("");
  const [customerId, setCustomerId] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [q, setQ] = useState("");
  const [date, setDate] = useState(isoDate());
  const [siteId, setSiteId] = useState("");
  const [note, setNote] = useState("");
  const [reference, setReference] = useState("");
  const [rawFunds, setFunds] = useState<FundChoice>(initialFundTxnId ? { mode: "pick", amounts: { [initialFundTxnId]: "" } } : AUTO);
  const [fundName, setFundName] = useState("");
  const [contractId, setContractId] = useState("");
  const [newContract, setNewContract] = useState("");
  const [billPhoto, setBillPhoto] = useState<string | null>(null);
  const [inPhoto, setInPhoto] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const { data: workers } = useWorkers({ q: outMode === "WORKER" ? q : "", filter: "all" });
  const account = accountId || accounts?.find((a) => a.kind === "CASH")?.id || accounts?.[0]?.id || "";
  const worker = workers?.find((w) => w.id === workerId);
  const { data: allSites } = useSites();
  const siteName = allSites?.find((s) => s.id === siteId)?.name;
  const [addingToSite, setAddingToSite] = useState(false);
  async function addToSite() {
    if (!worker || !siteId) return;
    setAddingToSite(true);
    try {
      await api.put(`/api/v1/workers/${worker.id}/sites`, { sites: [{ siteId, cycle: worker.sites[0]?.cycle ?? "DAILY", active: true }] });
      await qc.invalidateQueries({ queryKey: ["workers"] });
      toast(`${worker.name} added to ${siteName ?? "the site"}`);
    } catch (e) { toast(e instanceof ApiError ? e.message : "Could not add to the site", { tone: "error" }); } finally { setAddingToSite(false); }
  }
  const isCustomer = tab === "in" && fundType === "CUSTOMER_PAYMENT";
  const contractName = contracts?.find((c) => c.id === contractId)?.name;
  const nextInstalment = contractId ? `Instalment ${(activeFunds?.filter((f) => f.contract?.id === contractId).length ?? 0) + 1}` : "";
  const spendsFromFunds = tab === "out" && !(outMode === "EXPENSE" && payLater);
  const funds = resolveFundChoice(rawFunds, amount, Object.fromEntries((activeFunds ?? []).map((f) => [f.txnId, BigInt(f.remaining)])));
  const fundError = spendsFromFunds ? fundChoiceError(funds, amount, activeFunds) : null;
  const splitsAccounts = tab === "out" && outMode === "EXPENSE" && !payLater;
  const plan = planPayment({ total: Number(amount) > 0 ? toPaise(amount) : 0n, choice: funds, funds: activeFunds, typed: acctTyped, restAccountId: account, defaultAccountId: account });
  const accountError = splitsAccounts && Number(amount) > 0 && plan.left !== 0n ? "The amounts from each account must add up to the total" : null;

  function build(): EntryInput | null {
    const common = { date, note: note || undefined };
    const tag = { contractId: contractId || undefined, newContract: newContract || undefined };
    if (tab === "out" && outMode === "EXPENSE") return { kind: "EXPENSE", amount, categoryId: categoryId || undefined, paidTo: party || undefined, accountId: account, siteId: siteId || undefined, payLater, funds: fundsParam(funds), legs: splitsAccounts ? legsParam(plan.legs) : undefined, attachmentId: billPhoto ?? undefined, ...common };
    if (tab === "out") return workerId ? act === "BONUS" ? { kind: "WORKER_BONUS", bonusKind, workerId, amount, accountId: account, siteId: siteId || undefined, funds: fundsParam(funds), ...common } : { kind: act === "ADVANCE" ? "WORKER_ADVANCE" : "WORKER_WAGES", workerId, amount, accountId: account, siteId: siteId || undefined, funds: fundsParam(funds), ...common } : null;
    if (isCustomer) return customerId ? { kind: "CUSTOMER_PAYMENT", customerId, amount, mode: accounts?.find((a) => a.id === account)?.kind === "BANK" ? "BANK" : "CASH", accountId: account, reference: reference || undefined, ...tag, ...common } : null;
    return { kind: "MONEY_IN", amount, fundType, from: party || undefined, accountId: account, reference: reference || undefined, fundName: fundName || undefined, attachmentId: inPhoto ?? undefined, ...tag, ...common };
  }
  const entry = build();
  const valid = !!entry && Number(amount) > 0 && !fundError && !accountError;

  async function save(another: boolean) {
    if (!entry) return;
    setBusy(true);
    try {
      const { undoTxnId } = await submitEntry(entry);
      await qc.invalidateQueries();
      const msg = tab === "in" ? "Saved as a new fund" : "Saved";
      toast(msg, undoTxnId && ab.undo ? { action: { label: "Undo", run: async () => { await api.post(`/api/v1/txns/${undoTxnId}/void`, { reason: "Undone right after saving" }); await qc.invalidateQueries(); toast("Entry removed"); } } } : {});
      if (another) { setAmount(""); setParty(""); setNote(""); setReference(""); setFundName(""); setFunds(AUTO); setAcctTyped({}); setBillPhoto(null); setInPhoto(null); setBusy(false); } else onDone();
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
      {!ab.any && !!me && <p role="alert" className="rounded-xl bg-surface px-4 py-3 text-sm text-muted">Your role can&apos;t add entries. Ask the owner if you need to.</p>}
      <div role="tablist" className={cn("grid rounded-xl bg-surface p-1", ab.out && ab.in ? "grid-cols-2" : "grid-cols-1")}>
        {(["out", "in"] as const).filter((t) => (t === "out" ? ab.out : ab.in)).map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} onClick={() => { setTab(t); setQ(""); setFunds(AUTO); setAcctTyped({}); }}
            className={cn("h-11 rounded-lg text-base font-semibold transition", tab === t ? "bg-bg shadow-sm" : "text-muted")}>
            {t === "out" ? "Money out" : "Money in"}
          </button>
        ))}
      </div>

      <AmountInput value={amount} onChange={setAmount} autoFocus />

      {tab === "out" && (
        <>
          <div className="flex gap-2">
            {ab.expense && <Chip active={outMode === "EXPENSE"} onClick={() => setOutMode("EXPENSE")}>Expense</Chip>}
            {ab.workerPay && <Chip active={outMode === "WORKER"} onClick={() => setOutMode("WORKER")}>Worker pay</Chip>}
          </div>

          {outMode === "EXPENSE" ? (
            <>
              <div><Label>What for</Label><CategoryPicker value={categoryId} onChange={setCategoryId} /></div>
              <Input placeholder="Paid to (optional)" value={party} onChange={(e) => setParty(e.target.value)} />
              <label className="flex items-center justify-between rounded-xl border border-border px-4 py-3">
                <span><span className="block font-medium">Pay later (credit)</span><span className="block text-xs text-muted">Bought on credit. No fund is used until you pay.</span></span>
                <input type="checkbox" checked={payLater} onChange={(e) => setPayLater(e.target.checked)} className="size-5 accent-[var(--color-brand)]" />
              </label>
            </>
          ) : (
            <>
              <div className="flex flex-wrap gap-2">{ab.advance && <Chip active={act === "ADVANCE"} onClick={() => setAct("ADVANCE")}>Give advance</Chip>}{ab.wages && <Chip active={act === "WAGES"} onClick={() => setAct("WAGES")}>Pay wages</Chip>}{ab.wages && <Chip active={act === "BONUS"} onClick={() => setAct("BONUS")}>Pay bonus</Chip>}</div>
              <WorkerPicker value={workerId} onPick={(w) => { setWorkerId(w?.id ?? ""); if (w && act === "WAGES" && BigInt(w.toPayNow) > 0n) setAmount((Number(w.toPayNow) / 100).toString()); }} />
              <div><Label>Site (optional)</Label><SitePicker value={siteId} onChange={setSiteId} /></div>
              {siteId && worker && !worker.sites.some((s) => s.siteId === siteId) && can("payroll:rates") && (
                <div className="space-y-2 rounded-xl bg-amber-50 px-4 py-3 text-sm">
                  <p>{worker.name} is not on {siteName ?? "this site"} yet. Add them to it?</p>
                  <Button size="sm" variant="outline" disabled={addingToSite} onClick={addToSite}>Add to this site</Button>
                </div>
              )}
              {act === "BONUS" && (
                <>
                  <div className="flex flex-wrap gap-2">{BONUS_KINDS.map(([v, l]) => <Chip key={v} active={bonusKind === v} onClick={() => setBonusKind(v)}>{l}</Chip>)}</div>
                  <p className="text-sm text-muted">Extra on top of wages, paid now. It is not limited by what the worker is owed, and it does not change their balance.</p>
                </>
              )}
              {act === "WAGES" && worker && <p className="text-sm text-muted">Wages can&apos;t be more than <Amount paise={worker.balance} className="font-semibold text-ink" />.</p>}
            </>
          )}

          {spendsFromFunds && (splitsAccounts
            ? <FundPicker amount={amount} choice={funds} onChange={setFunds} showAccount autoPreview={false} />
            : <FundPicker amount={amount} choice={funds} onChange={setFunds} accountId={account} />)}
          {fundError && <p role="alert" className="text-sm text-danger">{fundError}</p>}
          {splitsAccounts
            ? <PaidWith accounts={accounts} total={Number(amount) > 0 ? toPaise(amount) : 0n} choice={funds} funds={activeFunds} typed={Object.keys(acctTyped).length ? acctTyped : { [account]: "" }} onTyped={setAcctTyped} restAccountId={account} onRest={setAccountId} plan={plan} />
            : !(outMode === "EXPENSE" && payLater) && accountChips}
          <DateChips value={date} onChange={setDate} />
          {outMode === "EXPENSE" && <div><Label>Site (optional)</Label><SitePicker value={siteId} onChange={setSiteId} /></div>}
          <Input placeholder="Note (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
          {outMode === "EXPENSE" && <PhotoField purpose="expense" label="Attachment (optional)" hint="Add a photo, PDF or Word file, like the bill." value={billPhoto} onChange={setBillPhoto} />}
        </>
      )}

      {tab === "in" && (
        <>
          <div><Label>Type</Label>
            <div className="flex flex-wrap gap-2">{FUND_TYPES.filter(([v]) => (v === "CUSTOMER_PAYMENT" ? ab.customerPayment : ab.fundIn)).map(([v, l]) => <Chip key={v} active={fundType === v} onClick={() => { setFundType(v); setQ(""); }}>{l}</Chip>)}</div></div>
          {isCustomer ? (
            <>
              <CustomerPicker value={customerId} name={customerName} onChange={(id, n) => { setCustomerId(id); setCustomerName(n); }} />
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
              <ContractPicker value={contractId} onChange={(id) => { setContractId(id); setNewContract(""); }} />
              {contractName && <p className="mt-2 text-xs text-muted">Tagged to <b>{contractName}</b></p>}
            </div>
          </div>

          {accountChips}
          <DateChips value={date} onChange={setDate} />
          <Input placeholder="Reference: cheque no. or UTR (optional)" value={reference} onChange={(e) => setReference(e.target.value)} />
          <Input placeholder="Note (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
          {!isCustomer && <PhotoField purpose="receipt" label="Attachment (optional)" hint="Add a photo, PDF or Word file, like the cheque or receipt." value={inPhoto} onChange={setInPhoto} />}
        </>
      )}

      <div className="sticky -bottom-5 -mx-5 -mb-5 space-y-2 border-t border-border bg-bg px-5 pb-5 pt-3">
        <Button full size="lg" disabled={!valid || busy} onClick={() => save(false)}>{busy ? "Saving…" : tab === "in" ? "Save as fund" : "Save"}</Button>
        <button disabled={!valid || busy} onClick={() => save(true)} className="w-full py-2 text-sm font-semibold text-brand disabled:opacity-40">Save and add another</button>
      </div>
    </div>
  );
}
