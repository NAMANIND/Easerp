"use client";
import { useState } from "react";
import { Plus } from "lucide-react";
import { useAllAccounts, useMoneyMutation } from "@/features/money/hooks";
import type { Account } from "@/features/money/types";
import { api, ApiError } from "@/shared/api-client";
import { toPaise } from "@/shared/money";
import { useMe } from "@/shared/use-me";
import { AppBar } from "@/ui/mobile/app-bar";
import { Badge, EmptyState, ListSkeleton, Row, Section } from "@/ui/mobile/list";
import { Amount } from "@/ui/mobile/money";
import { toast } from "@/ui/mobile/toast";
import { Button } from "@/ui/primitives/button";
import { Chip } from "@/ui/primitives/chip";
import { Field, Input } from "@/ui/primitives/input";
import { Sheet } from "@/ui/primitives/sheet";

const KINDS = [["CASH", "Cash"], ["BANK", "Bank"], ["WALLET", "Wallet / UPI"]] as const;

/** Where your money sits: cash in hand, bank accounts, wallets. The opening balance is what was there when you started. */
export default function AccountsSettings() {
  const { data, isLoading } = useAllAccounts();
  const { can } = useMe();
  const [editing, setEditing] = useState<Account | "new" | null>(null);
  const owner = can("settings:edit");
  return (
    <>
      <AppBar back title="Accounts" action={owner && <button aria-label="Add account" onClick={() => setEditing("new")} className="grid size-11 place-items-center rounded-full text-brand active:bg-surface"><Plus size={26} /></button>} />
      <main className="space-y-4 pb-8">
        {!owner && <p className="mx-4 rounded-xl bg-surface px-4 py-3 text-sm text-muted">Only the business owner can change accounts.</p>}
        {isLoading ? <ListSkeleton rows={3} /> : !data?.length ? <EmptyState title="No accounts" hint="Add cash in hand or a bank account." /> : (
          <Section>
            {data.map((a) => (
              <Row key={a.id} onClick={owner ? () => setEditing(a) : undefined} chevron={false}
                title={<span className={a.active === false ? "text-muted" : ""}>{a.name}</span>}
                subtitle={<>{KINDS.find(([k]) => k === a.kind)?.[1]} {a.active === false && <Badge>Hidden</Badge>}</>}
                trailing={<Amount paise={a.balance} className="font-semibold" />} />
            ))}
          </Section>
        )}
      </main>
      {editing && <AccountSheet key={editing === "new" ? "new" : editing.id} account={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
    </>
  );
}

function AccountSheet({ account, onClose }: { account: Account | null; onClose: () => void }) {
  const [name, setName] = useState(account?.name ?? "");
  const [kind, setKind] = useState<(typeof KINDS)[number][0]>(account?.kind ?? "BANK");
  const [opening, setOpening] = useState(account?.openingBalance ? String(Number(account.openingBalance) / 100) : "");
  const [active, setActive] = useState(account?.active !== false);
  const m = useMoneyMutation(() => {
    const openingBalance = opening ? toPaise(opening).toString() : "0";
    return account
      ? api.patch(`/api/v1/accounts/${account.id}`, { name: name.trim(), openingBalance, active })
      : api.post("/api/v1/accounts", { name: name.trim(), kind, openingBalance });
  });
  return (
    <Sheet open onClose={onClose} title={account ? "Edit account" : "Add account"}>
      <div className="space-y-5">
        <Field label="Name"><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. HDFC Current" autoFocus /></Field>
        {!account && <div><p className="mb-2 text-sm font-medium text-muted">Type</p><div className="flex flex-wrap gap-2">{KINDS.map(([v, l]) => <Chip key={v} active={kind === v} onClick={() => setKind(v)}>{l}</Chip>)}</div></div>}
        <Field label="Opening balance (₹)"><Input value={opening} inputMode="decimal" placeholder="0" onChange={(e) => /^\d*(\.\d{0,2})?$/.test(e.target.value) && setOpening(e.target.value)} /></Field>
        <p className="-mt-3 text-xs text-muted">The amount in the account when you started using Easerp. Changing it changes today&apos;s balance.</p>
        {account && (
          <label className="flex items-center justify-between rounded-xl border border-border px-4 py-3">
            <span><span className="block font-medium">Show in lists</span><span className="block text-xs text-muted">Hide an account you no longer use. Its history stays.</span></span>
            <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} className="size-5 accent-[var(--color-brand)]" />
          </label>
        )}
        <Button full size="lg" disabled={!name.trim() || m.isPending}
          onClick={() => m.mutate(undefined as never, { onSuccess: () => { toast("Saved"); onClose(); }, onError: (e) => toast(e instanceof ApiError ? e.message : "Could not save", { tone: "error" }) })}>Save</Button>
      </div>
    </Sheet>
  );
}
