"use client";
import { Check } from "lucide-react";
import { spillAcrossFunds } from "@/shared/funds";
import { shortDate } from "@/shared/dates";
import { formatINR, toPaise } from "@/shared/money";
import { cn } from "@/ui/cn";
import { Amount } from "@/ui/mobile/money";
import { useFunds } from "../hooks";
import { fundTypeLabel, type Fund } from "../types";

import type { FundChoice } from "../fund-choice";
export type { FundChoice };
export const AUTO: FundChoice = { mode: "auto" };

const fundName = (f: Fund) => f.name ?? f.txn.counterpartyName ?? fundTypeLabel(f.type);
const rupees = (p: bigint) => (Number(p) / 100).toString();

/** The `funds` value the API wants. */
export function fundsParam(c: FundChoice): "auto" | "none" | { fundTxnId: string; amount: string }[] {
  if (c.mode !== "pick") return c.mode;
  return Object.entries(c.amounts).filter(([, v]) => Number(v) > 0).map(([fundTxnId, v]) => ({ fundTxnId, amount: toPaise(v).toString() }));
}

/** A message when the chosen split is not valid, else null. */
export function fundChoiceError(c: FundChoice, amount: string, funds: Fund[] | undefined): string | null {
  if (c.mode !== "pick") return null;
  const picked = Object.entries(c.amounts).filter(([, v]) => Number(v) > 0);
  if (!picked.length) return "Pick a fund, or choose General funds";
  const total = picked.reduce((s, [, v]) => s + toPaise(v), 0n);
  if (amount && total > toPaise(amount)) return "Funds add up to more than the amount";
  for (const [id, v] of picked) {
    const f = funds?.find((x) => x.txnId === id);
    if (f && toPaise(v) > BigInt(f.remaining)) return `${fundName(f)} only has ${formatINR(f.remaining)} left`;
  }
  return null;
}

/** Round tick: green when selected. */
export function Tick({ on }: { on: boolean }) {
  return <span className={cn("grid size-6 shrink-0 place-items-center rounded-full border-2", on ? "border-success bg-success text-white" : "border-border")}>{on && <Check size={14} strokeWidth={3} />}</span>;
}

/** "Paid from": auto (oldest first), choose one or more funds, or general funds. */
export function FundPicker({ amount, choice, onChange, accountId, showAccount = false, autoPreview = true }: {
  amount: string; choice: FundChoice; onChange: (c: FundChoice) => void;
  /** Only offer funds held in this account (a fund can only pay from the account that holds it). */
  accountId?: string;
  /** Show which account holds each fund (used when the funds themselves decide the accounts). */
  showAccount?: boolean;
  /** Show the built-in "oldest first" preview in Auto mode. The New entry form draws its own, per account. */
  autoPreview?: boolean;
}) {
  const { data } = useFunds("active");
  const funds = [...(data ?? []).filter((f) => !accountId || f.txn.account.id === accountId)].sort((a, b) => +new Date(a.txn.date) - +new Date(b.txn.date));
  const total = amount && Number(amount) > 0 ? toPaise(amount) : 0n;
  const auto = spillAcrossFunds(total, funds.map((f) => ({ fundTxnId: f.txnId, remaining: BigInt(f.remaining) })));
  const byId = new Map(funds.map((f) => [f.txnId, f]));
  const pickedTotal = choice.mode === "pick" ? Object.values(choice.amounts).reduce((s, v) => s + (Number(v) > 0 ? toPaise(v) : 0n), 0n) : 0n;

  const toggle = (f: Fund) => {
    const cur = choice.mode === "pick" ? choice.amounts : {};
    if (f.txnId in cur) { const { [f.txnId]: _removed, ...rest } = cur; onChange({ mode: "pick", amounts: rest }); return; }
    const uncovered = total > pickedTotal ? total - pickedTotal : 0n;
    const take = uncovered > 0n ? (uncovered < BigInt(f.remaining) ? uncovered : BigInt(f.remaining)) : BigInt(f.remaining);
    onChange({ mode: "pick", amounts: { ...cur, [f.txnId]: rupees(take) } });
  };

  const modes = [["auto", "Auto"], ["pick", "Choose"], ["none", "General"]] as const;
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted">Paid from</p>
        <div role="tablist" className="flex rounded-lg bg-surface p-0.5 text-xs font-semibold">
          {modes.map(([m, l]) => (
            <button key={m} role="tab" aria-selected={choice.mode === m} onClick={() => onChange(m === "pick" ? { mode: "pick", amounts: {} } : { mode: m })}
              className={cn("rounded-md px-3 py-1.5 transition", choice.mode === m ? "bg-bg shadow-sm" : "text-muted")}>{l}</button>
          ))}
        </div>
      </div>

      {choice.mode === "none" && <p className="rounded-xl bg-surface px-4 py-3 text-sm text-muted">Not taken from any fund. It is saved as <b>general funds</b>, and you can link it to a fund later from the transaction.</p>}

      {choice.mode === "auto" && autoPreview && (
        <div className="divide-y divide-border rounded-xl border border-border">
          {funds.length === 0 && <p className="px-4 py-3 text-sm text-muted">No funds yet, so this is saved as general funds.</p>}
          {auto.parts.map((p) => {
            const f = byId.get(p.fundTxnId)!;
            return <div key={p.fundTxnId} className="flex items-center gap-3 px-4 py-3"><Tick on /><div className="min-w-0 flex-1"><p className="font-medium">{fundName(f)}</p><p className="text-xs text-muted">oldest first · {formatINR(f.remaining)} left</p></div><Amount paise={p.amount} tone="out" className="font-semibold" /></div>;
          })}
          {total > 0n && auto.general > 0n && funds.length > 0 && <div className="flex items-center justify-between px-4 py-3"><p className="font-medium">General funds</p><Amount paise={auto.general} className="font-semibold" /></div>}
          {total === 0n && funds.length > 0 && <p className="px-4 py-3 text-sm text-muted">The oldest fund with money left is used first and carries on into the next.</p>}
        </div>
      )}

      {choice.mode === "pick" && (
        <>
          <div className="max-h-56 divide-y divide-border overflow-y-auto rounded-xl border border-border">
            {funds.length === 0 && <p className="px-4 py-3 text-sm text-muted">No funds have money left.</p>}
            {funds.map((f) => {
              const on = f.txnId in choice.amounts;
              return (
                <div key={f.id} className={cn(on && "bg-brand-soft/60")}>
                  <button onClick={() => toggle(f)} className="flex w-full items-center gap-3 px-4 py-3 text-left">
                    <Tick on={on} />
                    <span className="min-w-0 flex-1"><span className="block truncate font-medium">{fundName(f)}</span><span className="block truncate text-xs text-muted">{showAccount && <b className="font-semibold text-ink">{f.txn.account.name} · </b>}{f.contract?.name ?? fundTypeLabel(f.type)} · {shortDate(f.txn.date)}</span></span>
                    <span className="text-sm"><Amount paise={f.remaining} className="font-semibold" /><span className="block text-right text-xs text-muted">left</span></span>
                  </button>
                  {on && (
                    <div className="flex items-center gap-2 px-4 pb-3 pl-14">
                      <span className="text-sm text-muted">Take ₹</span>
                      <input inputMode="decimal" value={choice.amounts[f.txnId]} aria-label={`Amount from ${fundName(f)}`}
                        onChange={(e) => /^\d*(\.\d{0,2})?$/.test(e.target.value) && onChange({ mode: "pick", amounts: { ...choice.amounts, [f.txnId]: e.target.value } })}
                        className="h-10 w-32 rounded-lg border border-border bg-bg px-3 text-base font-semibold outline-none focus:border-brand" />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          {total > 0n && (
            <p className={cn("text-sm", pickedTotal === total ? "text-success" : pickedTotal > total ? "text-danger" : "text-muted")}>
              {pickedTotal === total ? "Fully covered" : pickedTotal > total ? "More than the amount" : `${formatINR(pickedTotal)} of ${formatINR(total)} covered. The rest is general funds.`}
            </p>
          )}
        </>
      )}
    </div>
  );
}
