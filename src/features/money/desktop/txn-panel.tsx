"use client";
import Link from "next/link";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { PiggyBank } from "lucide-react";
import { api, ApiError } from "@/shared/api-client";
import { shortDate, dateTime } from "@/shared/dates";
import { formatINR, toPaise } from "@/shared/money";
import { useMe } from "@/shared/use-me";
import { Button } from "@/ui/primitives/button";
import { AttachmentThumb } from "@/features/uploads/attachment-thumb";
import { Amount } from "@/ui/mobile/money";
import { cn } from "@/ui/cn";
import { CategoryPicker, SitePicker } from "../mobile/pickers";
import { toast } from "@/ui/mobile/toast";
import { DField, DInput } from "@/ui/desktop/controls";
import { DetailList, SidePanel } from "@/ui/desktop/money-side-panel";
import { useFunds, useMoneyMutation, useTxnDetail } from "../hooks";
import { fundTypeLabel, type Txn, type TxnDetail } from "../types";

type Mode = "view" | "link" | "edit" | "void";
const err = (e: unknown) => toast(e instanceof ApiError ? e.message : "Something went wrong", { tone: "error" });

/** Right-hand panel for one transaction: details, which fund paid it, link to a fund, edit, void. */
export function TxnPanel({ txn, onClose }: { txn: Txn | null; onClose: () => void }) {
  const [mode, setMode] = useState<Mode>("view");
  const { data: detail } = useTxnDetail(txn?.id ?? null);
  const close = () => { setMode("view"); onClose(); };
  const title = txn ? (txn.direction === "IN" ? "Money in" : txn.direction === "OUT" ? "Money out" : "Transfer") : "";
  return (
    <SidePanel open={!!txn} onClose={close} title={title} subtitle={txn ? dateTime(txn.date, txn.createdAt) : undefined}>
      {txn && (mode === "view" ? <View txn={txn} detail={detail} go={setMode} /> :
        mode === "link" ? <Link2Fund txn={txn} back={() => setMode("view")} /> :
        mode === "edit" ? <Edit key={txn.id} txn={txn} detail={detail} back={() => setMode("view")} /> :
        <Void txn={txn} done={close} back={() => setMode("view")} />)}
    </SidePanel>
  );
}

function View({ txn, detail, go }: { txn: Txn; detail: TxnDetail | undefined; go: (m: Mode) => void }) {
  const { can } = useMe();
  const paidFrom = (detail?.asChild ?? []).filter((l) => !l.voidedAt && l.linkType.name === "Paid from");
  const untraced = BigInt(txn.amount) - BigInt(txn.derived?.traced ?? "0");
  const canVoid = !txn.voidedAt && ["MANUAL", "TRANSFER", "PAYABLE"].includes(txn.source) && can("money:void");
  const canEdit = !txn.voidedAt && txn.source === "MANUAL" && can(txn.direction === "IN" ? "money:receive" : txn.direction === "OUT" ? "money:add" : "money:transfer");
  const canLink = txn.direction === "OUT" && !txn.voidedAt && untraced > 0n && can("money:link");
  const fundId = (detail as unknown as { fund?: { id: string } } | undefined)?.fund?.id;
  return (
    <>
      <Amount paise={txn.amount} tone={txn.direction === "IN" ? "in" : txn.direction === "OUT" ? "out" : "none"} className="block text-4xl font-bold" />
      <DetailList rows={[
        [txn.direction === "IN" ? "From" : "Paid to", txn.counterpartyName], ["Category", txn.category?.name],
        ["Account", txn.toAccount ? `${txn.account.name} → ${txn.toAccount.name}` : txn.account.name], ["Note", txn.note],
        ["Source", txn.source === "MANUAL" ? null : txn.source.charAt(0) + txn.source.slice(1).toLowerCase()],
        ["Deleted", txn.voidedAt ? txn.voidReason ?? "Yes" : null],
      ]} />
      {!!detail?.group?.length && (
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">Same payment, also paid from</p>
              <div className="divide-y divide-border rounded-lg border border-border">
                {detail.group.map((g) => <div key={g.id} className={cn("flex items-center justify-between px-4 py-3", g.voidedAt && "line-through opacity-60")}><span className="font-medium">{g.account.name}</span><Amount paise={g.amount} className="font-semibold" /></div>)}
              </div>
              <p className="text-xs text-muted">Deleting this entry deletes the whole payment.</p>
            </div>
          )}
      {(txn as unknown as { attachmentId?: string | null }).attachmentId && (
        <div className="space-y-1.5">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">Attached photo</p>
          <AttachmentThumb id={(txn as unknown as { attachmentId: string }).attachmentId} alt="Attached photo" className="h-32 w-full max-w-[220px]" />
        </div>
      )}
      {txn.direction === "IN" && txn.fund && (
        <div className="flex items-center gap-3 rounded-lg bg-brand-soft/60 p-4">
          <PiggyBank className="shrink-0 text-brand" />
          <div className="min-w-0 flex-1"><p className="font-semibold">{txn.fund.name ?? fundTypeLabel(txn.fund.type)}</p><p className="text-xs text-muted">This money is a fund</p></div>
          {fundId && <Link href={`/money/funds/${fundId}`} className="text-sm font-semibold text-brand">Open fund</Link>}
        </div>
      )}
      {txn.direction === "OUT" && (
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">Paid from</p>
          {paidFrom.length === 0 ? <p className="rounded-lg bg-surface px-4 py-3 text-sm text-muted">Not taken from any fund (general funds).</p> : (
            <ul className="divide-y divide-border rounded-lg border border-border text-sm">
              {paidFrom.map((l) => <li key={l.id} className="flex items-center justify-between px-4 py-2.5"><span className="font-medium">{l.parent.fund?.name ?? l.parent.counterpartyName ?? "Fund"}</span><Amount paise={l.amount ?? "0"} className="font-semibold" /></li>)}
            </ul>
          )}
          {untraced > 0n && <p className="text-xs text-muted">{formatINR(untraced)} is not linked to a fund yet.</p>}
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        {canLink && <Button size="sm" variant="soft" onClick={() => go("link")}>Link to a fund</Button>}
        {canEdit && <Button size="sm" variant="outline" onClick={() => go("edit")}>Edit details</Button>}
        {canVoid && <Button size="sm" variant="dangerOutline" onClick={() => go("void")}>Delete</Button>}
      </div>
      {!canVoid && !txn.voidedAt && txn.source !== "MANUAL" && <p className="text-sm text-muted">Created from {txn.source.toLowerCase()}. Delete it from there.</p>}
    </>
  );
}

function Link2Fund({ txn, back }: { txn: Txn; back: () => void }) {
  const { data: funds } = useFunds("active");
  // a fund can only pay for entries made from the account that holds it
  const sameAccount = funds?.filter((f) => f.txn.account.id === txn.account.id);
  const { data: types } = useQuery({ queryKey: ["link-types"], queryFn: () => api.get<{ id: string; name: string }[]>("/api/v1/link-types"), staleTime: 300_000 });
  const untraced = BigInt(txn.amount) - BigInt(txn.derived?.traced ?? "0");
  const [fundTxnId, setFundTxnId] = useState("");
  const [amount, setAmount] = useState("");
  const m = useMoneyMutation(() => api.post("/api/v1/txn-links", { parentTxnId: fundTxnId, childTxnId: txn.id, linkTypeId: types!.find((t) => t.name === "Paid from")!.id, amount: toPaise(amount).toString() }));
  const pick = (id: string, remaining: string) => { setFundTxnId(id); const take = BigInt(remaining) < untraced ? BigInt(remaining) : untraced; setAmount((Number(take) / 100).toString()); };
  return (
    <>
      <p className="text-sm text-muted">Choose the fund this money came from. Up to <b className="text-ink">{formatINR(untraced)}</b> can be linked.</p>
      <ul className="divide-y divide-border rounded-lg border border-border text-sm">
        {sameAccount?.map((f) => (
          <li key={f.id}><label className="flex cursor-pointer items-center gap-3 px-4 py-3 hover:bg-surface/60">
            <input type="radio" name="fund" checked={fundTxnId === f.txnId} onChange={() => pick(f.txnId, f.remaining)} className="accent-[var(--color-brand)]" />
            <span className="min-w-0 flex-1"><span className="block font-medium">{f.name ?? f.txn.counterpartyName ?? fundTypeLabel(f.type)}</span><span className="block text-xs text-muted">{f.contract?.name ?? shortDate(f.txn.date)}</span></span>
            <span><Amount paise={f.remaining} className="font-semibold" /> <span className="text-xs text-muted">left</span></span>
          </label></li>
        ))}
        {sameAccount?.length === 0 && <li className="px-4 py-6 text-center text-muted">No fund held in {txn.account.name} has money left.</li>}
      </ul>
      {fundTxnId && <DField label="Amount from this fund (₹)"><DInput inputMode="decimal" value={amount} onChange={(e) => /^\d*(\.\d{0,2})?$/.test(e.target.value) && setAmount(e.target.value)} /></DField>}
      <div className="flex gap-2">
        <Button size="sm" disabled={!fundTxnId || !amount || Number(amount) <= 0 || !types || m.isPending} onClick={() => m.mutate(undefined as never, { onSuccess: () => { toast("Linked to fund"); back(); }, onError: err })}>Link</Button>
        <Button size="sm" variant="ghost" onClick={back}>Back</Button>
      </div>
    </>
  );
}

function Edit({ txn, detail, back }: { txn: Txn; detail: TxnDetail | undefined; back: () => void }) {
  const [note, setNote] = useState(txn.note ?? "");
  const [party, setParty] = useState(txn.counterpartyName ?? "");
  const [categoryId, setCategoryId] = useState(txn.category?.id ?? "");
  const [siteId, setSiteId] = useState(detail?.siteId ?? "");
  const [amount, setAmount] = useState(String(Number(txn.amount) / 100));
  const isTransfer = txn.direction === "TRANSFER";
  const linked = (detail?.asChild.filter((l) => !l.voidedAt).length ?? 0) + (detail?.asParent.filter((l) => !l.voidedAt).length ?? 0);
  const amountLocked = !detail || linked > 0 || !!detail.payable;
  const m = useMoneyMutation((body: Record<string, unknown>) => api.patch(`/api/v1/txns/${txn.id}`, body));
  function save() {
    const body: Record<string, unknown> = {};
    if (note.trim() !== (txn.note ?? "")) body.note = note.trim() || null;
    if (!isTransfer) {
      if (party.trim() !== (txn.counterpartyName ?? "")) body.counterpartyName = party.trim() || null;
      if (categoryId !== (txn.category?.id ?? "")) body.categoryId = categoryId || null;
      if (siteId !== (detail?.siteId ?? "")) body.siteId = siteId || null;
      if (!amountLocked && toPaise(amount) !== BigInt(txn.amount)) body.amount = toPaise(amount).toString();
    }
    if (!Object.keys(body).length) { back(); return; }
    m.mutate(body, { onSuccess: () => { toast("Saved"); back(); }, onError: err });
  }
  return (
    <>
      {!isTransfer && <DField label="Amount (₹)" hint={amountLocked ? (detail ? "Locked: this entry is linked to a fund or a purchase. Delete it and enter it again to change the amount." : "Loading…") : undefined}>
        <DInput value={amount} inputMode="decimal" disabled={amountLocked} onChange={(e) => /^\d*(\.\d{0,2})?$/.test(e.target.value) && setAmount(e.target.value)} /></DField>}
      {!isTransfer && <DField label={txn.direction === "IN" ? "From" : "Paid to"}><DInput value={party} onChange={(e) => setParty(e.target.value)} /></DField>}
      {!isTransfer && <div><span className="mb-1.5 block text-sm font-medium">Category</span><CategoryPicker dense value={categoryId} onChange={setCategoryId} /></div>}
      {!isTransfer && <div><span className="mb-1.5 block text-sm font-medium">Site</span><SitePicker dense value={siteId} onChange={setSiteId} /></div>}
      <DField label="Note"><DInput value={note} onChange={(e) => setNote(e.target.value)} /></DField>
      <div className="flex gap-2"><Button size="sm" disabled={m.isPending || (!isTransfer && (!amount || Number(amount) <= 0))} onClick={save}>Save</Button><Button size="sm" variant="ghost" onClick={back}>Cancel</Button></div>
    </>
  );
}

function Void({ txn, done, back }: { txn: Txn; done: () => void; back: () => void }) {
  const [reason, setReason] = useState("");
  const m = useMoneyMutation(() => api.post(`/api/v1/txns/${txn.id}/void`, { reason }));
  return (
    <>
      <p className="text-sm text-muted">The entry stays visible, struck through, and no longer counts toward any balance. Its fund links are cancelled.</p>
      <DField label="Reason"><DInput value={reason} onChange={(e) => setReason(e.target.value)} autoFocus /></DField>
      <div className="flex gap-2"><Button size="sm" variant="danger" disabled={reason.trim().length < 3 || m.isPending} onClick={() => m.mutate(undefined as never, { onSuccess: () => { toast("Deleted"); done(); }, onError: err })}>Delete entry</Button><Button size="sm" variant="ghost" onClick={back}>Cancel</Button></div>
    </>
  );
}
