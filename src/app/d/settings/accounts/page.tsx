"use client";
import { useState } from "react";
import { Plus } from "lucide-react";
import { useAllAccounts, useMoneyMutation } from "@/features/money/hooks";
import type { Account } from "@/features/money/types";
import { OwnerNotice, api, errText } from "@/features/settings/desktop/kit";
import { toPaise } from "@/shared/money";
import { useMe } from "@/shared/use-me";
import { DField, DInput, DSelect, Toggle } from "@/ui/desktop/controls";
import { DataTable, Modal, PageHeader, Panel } from "@/ui/desktop/page";
import { Amount } from "@/ui/mobile/money";
import { toast } from "@/ui/mobile/toast";
import { Button } from "@/ui/primitives/button";

const KINDS = [["CASH", "Cash"], ["BANK", "Bank"], ["WALLET", "Wallet / UPI"]] as const;

export default function AccountsSettings() {
  const { data, isLoading } = useAllAccounts();
  const { can } = useMe();
  const owner = can("settings:edit");
  const [editing, setEditing] = useState<Account | "new" | null>(null);
  return (
    <>
      <PageHeader title="Accounts" description="Where your money sits: cash in hand, bank accounts, wallets." actions={owner && <Button size="sm" onClick={() => setEditing("new")}><Plus size={16} />Add account</Button>} />
      {!owner && <OwnerNotice what="accounts" />}
      <Panel>
        <DataTable rows={data} loading={isLoading} empty="No accounts. Add cash in hand or a bank account." onRowClick={owner ? (r) => setEditing(r) : undefined}
          columns={[
            { key: "n", header: "Account", cell: (a) => <span className={a.active === false ? "text-muted" : "font-medium"}>{a.name}</span> },
            { key: "k", header: "Type", cell: (a) => KINDS.find(([k]) => k === a.kind)?.[1] },
            { key: "o", header: "Opening balance", align: "right", cell: (a) => <Amount paise={a.openingBalance ?? "0"} /> },
            { key: "b", header: "Balance now", align: "right", cell: (a) => <Amount paise={a.balance} className="font-semibold" /> },
            { key: "s", header: "Status", cell: (a) => (a.active === false ? <span className="text-muted">Hidden</span> : "Active") },
          ]} />
      </Panel>
      {editing && <AccountDialog key={editing === "new" ? "new" : editing.id} account={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
    </>
  );
}

function AccountDialog({ account, onClose }: { account: Account | null; onClose: () => void }) {
  const [name, setName] = useState(account?.name ?? "");
  const [kind, setKind] = useState<(typeof KINDS)[number][0]>(account?.kind ?? "BANK");
  const [opening, setOpening] = useState(account?.openingBalance ? String(Number(account.openingBalance) / 100) : "");
  const [active, setActive] = useState(account?.active !== false);
  const m = useMoneyMutation(() => {
    const openingBalance = opening ? toPaise(opening).toString() : "0";
    return account ? api.patch(`/api/v1/accounts/${account.id}`, { name: name.trim(), openingBalance, active }) : api.post("/api/v1/accounts", { name: name.trim(), kind, openingBalance });
  });
  return (
    <Modal open onClose={onClose} title={account ? "Edit account" : "Add account"}>
      <div className="grid gap-4 sm:grid-cols-2">
        <DField label="Name" className="sm:col-span-2"><DInput value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. HDFC Current" autoFocus /></DField>
        {!account && <DField label="Type"><DSelect value={kind} onChange={(e) => setKind(e.target.value as typeof kind)}>{KINDS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</DSelect></DField>}
        <DField label="Opening balance (₹)" hint="The amount in the account when you started. Changing it changes today's balance."><DInput value={opening} inputMode="decimal" placeholder="0" onChange={(e) => /^\d*(\.\d{0,2})?$/.test(e.target.value) && setOpening(e.target.value)} /></DField>
        {account && <label className="flex items-center justify-between rounded-lg border border-border px-3 py-2.5 sm:col-span-2"><span><span className="block text-sm font-medium">Show in lists</span><span className="block text-xs text-muted">Hide an account you no longer use. Its history stays.</span></span><Toggle label="Show in lists" checked={active} onChange={setActive} /></label>}
      </div>
      <div className="mt-6 flex justify-end gap-2"><Button size="sm" variant="ghost" onClick={onClose}>Cancel</Button>
        <Button size="sm" disabled={!name.trim() || m.isPending} onClick={() => m.mutate(undefined as never, { onSuccess: () => { toast("Saved"); onClose(); }, onError: (e) => toast(errText(e), { tone: "error" }) })}>Save</Button></div>
    </Modal>
  );
}
