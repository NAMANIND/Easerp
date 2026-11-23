"use client";
import { formatINR, toPaise } from "@/shared/money";
import { cn } from "@/ui/cn";
import { Amount } from "@/ui/mobile/money";
import type { Account, Fund } from "../types";
import { accountAmounts, legsFromAccounts, legsFromPicks, uncoveredByFunds, type FundRow, type Leg } from "../legs";
import type { FundChoice } from "../fund-choice";
import { Tick } from "./fund-picker";

const Label = ({ children }: { children: React.ReactNode }) => <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">{children}</p>;

export const fundRows = (funds: Fund[] | undefined): FundRow[] =>
  (funds ?? []).map((f) => ({ txnId: f.txnId, accountId: f.txn.account.id, remaining: BigInt(f.remaining), date: +new Date(f.txn.date) }));

const picksOf = (c: FundChoice): Record<string, bigint> =>
  c.mode === "pick" ? Object.fromEntries(Object.entries(c.amounts).filter(([, v]) => Number(v) > 0).map(([k, v]) => [k, toPaise(v)])) : {};

/** The legs a payment will be saved as, plus what still needs the user's attention. */
export function planPayment(opts: { total: bigint; choice: FundChoice; funds: Fund[] | undefined; typed: Record<string, string>; restAccountId: string; defaultAccountId: string }) {
  const rows = fundRows(opts.funds);
  if (opts.choice.mode === "pick") {
    const { legs, rest } = legsFromPicks(opts.total, picksOf(opts.choice), rows, opts.restAccountId);
    return { legs, rest, left: 0n };
  }
  const typed = Object.keys(opts.typed).length ? opts.typed : { [opts.defaultAccountId]: "" };
  const { amounts, left } = accountAmounts(opts.total, typed, toPaise);
  return { legs: legsFromAccounts(amounts, opts.choice.mode), rest: 0n, left };
}

/**
 * "Paid with". Manual funds decide the accounts by themselves, so no account is asked for (only for any part no
 * fund covers). Auto / General lets the user pay from one account or several.
 */
export function PaidWith({ accounts, total, choice, funds, typed, onTyped, restAccountId, onRest, plan }: {
  accounts: Account[] | undefined; total: bigint; choice: FundChoice; funds: Fund[] | undefined;
  typed: Record<string, string>; onTyped: (t: Record<string, string>) => void;
  restAccountId: string; onRest: (id: string) => void;
  plan: { legs: Leg[]; rest: bigint; left: bigint };
}) {
  const name = (id: string) => accounts?.find((a) => a.id === id)?.name ?? "Account";
  const rows = fundRows(funds);
  const overdrawn = plan.legs.filter((l) => { const a = accounts?.find((x) => x.id === l.accountId); return a && BigInt(a.balance) < l.amount; });
  const overdraft = overdrawn.length > 0 && (
    <div role="status" className="space-y-1 rounded-xl bg-danger/10 px-4 py-3 text-sm text-danger">
      {overdrawn.map((l) => { const a = accounts!.find((x) => x.id === l.accountId)!; return <p key={l.accountId}><b>{a.name}</b> has {formatINR(a.balance)}. This takes it to <b className="whitespace-nowrap">−{formatINR(l.amount - BigInt(a.balance))}</b>.</p>; })}
    </div>
  );

  if (choice.mode === "pick") {
    return (
      <div className="space-y-3">
        <Label>Paid with</Label>
        {plan.legs.length === 0 ? <p className="rounded-xl bg-surface px-4 py-3 text-sm text-muted">The accounts come from the funds you choose.</p> : (
          <div className="divide-y divide-border rounded-xl border border-border">
            {plan.legs.map((l) => <div key={l.accountId} className="flex items-center gap-3 px-4 py-3"><Tick on /><span className="flex-1 font-medium">{name(l.accountId)}</span><Amount paise={l.amount} tone="out" className="font-semibold" /></div>)}
          </div>
        )}
        {plan.rest > 0n && (
          <div>
            <p className="mb-2 text-sm text-muted"><b className="text-ink">{formatINR(plan.rest)}</b> is not covered by a fund. Pay it from:</p>
            <div className="flex flex-wrap gap-2">
              {accounts?.map((a) => (
                <button key={a.id} onClick={() => onRest(a.id)} className={cn("flex h-10 items-center gap-2 rounded-full border px-4 text-sm font-semibold", restAccountId === a.id ? "border-success bg-success/10 text-success" : "border-border")}>
                  <Tick on={restAccountId === a.id} />{a.name}
                </button>
              ))}
            </div>
          </div>
        )}
        {overdraft}
      </div>
    );
  }

  const selected = Object.keys(typed);
  const multi = selected.length > 1;
  const toggle = (id: string) => {
    if (id in typed) { if (selected.length > 1) { const { [id]: _x, ...rest } = typed; onTyped(rest); } return; }
    onTyped({ ...typed, [id]: "" });
  };
  return (
    <div className="space-y-3">
      <Label>Paid with</Label>
      <div className="divide-y divide-border rounded-xl border border-border">
        {accounts?.map((a) => {
          const on = a.id in typed;
          const leg = plan.legs.find((l) => l.accountId === a.id);
          const short = on && leg && choice.mode === "auto" ? uncoveredByFunds(leg, rows) : 0n;
          return (
            <div key={a.id} className={cn(on && "bg-success/5")}>
              <button onClick={() => toggle(a.id)} className="flex w-full items-center gap-3 px-4 py-3 text-left">
                <Tick on={on} />
                <span className="min-w-0 flex-1"><span className="block font-medium">{a.name}</span><span className="block text-xs text-muted">{formatINR(a.balance)} in hand</span></span>
                {on && !multi && <Amount paise={total} tone="out" className="font-semibold" />}
              </button>
              {on && multi && (
                <div className="flex items-center gap-2 px-4 pb-3 pl-14">
                  <span className="text-sm text-muted">₹</span>
                  <input inputMode="decimal" value={typed[a.id]} aria-label={`Amount from ${a.name}`} placeholder="0"
                    onChange={(e) => /^\d*(\.\d{0,2})?$/.test(e.target.value) && onTyped({ ...typed, [a.id]: e.target.value })}
                    className="h-10 w-32 rounded-lg border border-border bg-bg px-3 text-base font-semibold outline-none focus:border-brand" />
                </div>
              )}
              {on && choice.mode === "auto" && leg && (
                <p className={cn("px-4 pb-3 pl-14 text-xs", short > 0n ? "text-danger" : "text-success")}>
                  {short === 0n ? "Traced to the oldest funds in this account" : leg.amount === short ? "No fund in this account, saved without a fund" : `${formatINR(short)} not covered by a fund in this account`}
                </p>
              )}
            </div>
          );
        })}
      </div>
      {multi && total > 0n && (
        <p className={cn("text-sm", plan.left === 0n ? "text-success" : plan.left > 0n ? "text-muted" : "text-danger")}>
          {plan.left === 0n ? "Adds up to the amount" : plan.left > 0n ? `${formatINR(plan.left)} still to assign` : `${formatINR(-plan.left)} more than the amount`}
        </p>
      )}
      {!multi && <p className="text-xs text-muted">Tap another account to pay from more than one.</p>}
      {overdraft}
    </div>
  );
}
