"use client";
import Link from "next/link";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { PiggyBank } from "lucide-react";
import { api, ApiError } from "@/shared/api-client";
import { shortDate, dateTime } from "@/shared/dates";
import { formatINR, toPaise } from "@/shared/money";
import { AttachmentThumb } from "@/features/uploads/attachment-thumb";
import { Amount } from "@/ui/mobile/money";
import { Row } from "@/ui/mobile/list";
import { toast } from "@/ui/mobile/toast";
import { cn } from "@/ui/cn";
import { Button } from "@/ui/primitives/button";
import { Field, Input } from "@/ui/primitives/input";
import { Sheet } from "@/ui/primitives/sheet";
import { useFunds, useMoneyMutation, useTxnDetail } from "../hooks";
import { fundTypeLabel, type Txn, type TxnDetail } from "../types";
import { useMe } from "@/shared/use-me";
import { CategoryPicker, SitePicker } from "./pickers";

/** Details of one transaction: which fund paid it, link it to a fund later, or void it. */
export function TxnSheet({ txn, onClose }: { txn: Txn | null; onClose: () => void }) {
  const [mode, setMode] = useState<"view" | "void" | "link" | "edit">("view");
  const { can } = useMe();
  const [reason, setReason] = useState("");
  const [fundTxnId, setFundTxnId] = useState("");
  const [linkAmount, setLinkAmount] = useState("");
  const { data: detail } = useTxnDetail(txn?.id ?? null);
  const { data: funds } = useFunds("active");
  const { data: types } = useQuery({ queryKey: ["link-types"], queryFn: () => api.get<{ id: string; name: string }[]>("/api/v1/link-types"), staleTime: 300_000 });
  const voidM = useMoneyMutation(() => api.post(`/api/v1/txns/${txn!.id}/void`, { reason }));
  const linkM = useMoneyMutation(() => api.post("/api/v1/txn-links", { parentTxnId: fundTxnId, childTxnId: txn!.id, linkTypeId: types!.find((t) => t.name === "Paid from")!.id, amount: toPaise(linkAmount).toString() }));

  const canVoid = txn && !txn.voidedAt && (txn.source === "MANUAL" || txn.source === "TRANSFER" || txn.source === "PAYABLE") && can("money:void");
  const close = () => { setMode("view"); setReason(""); setFundTxnId(""); setLinkAmount(""); onClose(); };
  const canEdit = !!txn && !txn.voidedAt && txn.source === "MANUAL" && can(txn.direction === "IN" ? "money:receive" : txn.direction === "OUT" ? "money:add" : "money:transfer");
  const paidFrom = (detail?.asChild ?? []).filter((l) => !l.voidedAt && l.linkType.name === "Paid from");
  const untraced = txn ? BigInt(txn.amount) - BigInt(txn.derived?.traced ?? "0") : 0n;
  const canLink = txn && txn.direction === "OUT" && !txn.voidedAt && untraced > 0n && can("money:link");
  const err = (e: unknown) => toast(e instanceof ApiError ? e.message : "Failed", { tone: "error" });
  const pick = (id: string, remaining: string) => { setFundTxnId(id); const take = BigInt(remaining) < untraced ? BigInt(remaining) : untraced; setLinkAmount((Number(take) / 100).toString()); };

  return (
    <Sheet open={!!txn} onClose={close} title={txn ? (txn.direction === "IN" ? "Money in" : txn.direction === "OUT" ? "Money out" : "Transfer") : ""}>
      {txn && mode === "view" && (
        <div className="space-y-4">
          <Amount paise={txn.amount} tone={txn.direction === "IN" ? "in" : txn.direction === "OUT" ? "out" : "none"} className="block text-4xl font-bold" />
          <div className="-mx-1 divide-y divide-border rounded-card border border-border">
            <Row chevron={false} title="Date" trailing={dateTime(txn.date, txn.createdAt)} />
            {txn.counterpartyName && <Row chevron={false} title={txn.direction === "IN" ? "From" : "Paid to"} trailing={txn.counterpartyName} />}
            {txn.category && <Row chevron={false} title="Category" trailing={txn.category.name} />}
            <Row chevron={false} title="Account" trailing={txn.account.name} />
            {txn.note && <Row chevron={false} title="Note" trailing={txn.note} />}
            {txn.voidedAt && <Row chevron={false} title="Deleted" subtitle={txn.voidReason ?? undefined} />}
          </div>
          {!!detail?.group?.length && (
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">Same payment, also paid from</p>
              <div className="divide-y divide-border rounded-xl border border-border">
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
            <div className="flex items-center gap-3 rounded-xl bg-brand-soft/60 p-4">
              <PiggyBank className="shrink-0 text-brand" />
              <div className="min-w-0 flex-1"><p className="font-semibold">{txn.fund.name ?? fundTypeLabel(txn.fund.type)}</p><p className="text-xs text-muted">This money is a fund</p></div>
              {detail?.fund && <Link href={`/money/funds/${(detail as unknown as { fund: { id: string } }).fund.id}`} className="text-sm font-semibold text-brand">Open</Link>}
            </div>
          )}

          {txn.direction === "OUT" && (
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">Paid from</p>
              {paidFrom.length === 0 ? <p className="rounded-xl bg-surface px-4 py-3 text-sm text-muted">Not taken from any fund (general funds).</p> : (
                <div className="divide-y divide-border rounded-xl border border-border">
                  {paidFrom.map((l) => <div key={l.id} className="flex items-center justify-between px-4 py-3"><span className="font-medium">{l.parent.fund?.name ?? l.parent.counterpartyName ?? "Fund"}</span><Amount paise={l.amount ?? "0"} className="font-semibold" /></div>)}
                </div>
              )}
              {canLink && <p className="text-xs text-muted">{formatINR(untraced)} is not linked to a fund yet.</p>}
              {canLink && <Button full variant="soft" onClick={() => setMode("link")}>Link to a fund</Button>}
            </div>
          )}

          {canEdit && <Button full variant="soft" onClick={() => setMode("edit")}>Edit details</Button>}
          {canVoid && <Button full variant="dangerOutline" onClick={() => setMode("void")}>Delete this entry</Button>}
          {!canVoid && !txn.voidedAt && txn.source !== "MANUAL" && can("money:void") && <p className="text-sm text-muted">Created from {txn.source.toLowerCase()}. Delete it from there.</p>}
        </div>
      )}

      {txn && mode === "link" && (
        <div className="space-y-4">
          <p className="text-sm text-muted">Choose the fund this money came from. Up to <b className="text-ink">{formatINR(untraced)}</b> can be linked.</p>
          <div className="max-h-60 divide-y divide-border overflow-y-auto rounded-xl border border-border">
            {funds?.filter((f) => f.txn.account.id === txn.account.id).map((f) => (
              <button key={f.id} onClick={() => pick(f.txnId, f.remaining)} className={cn("flex w-full items-center justify-between px-4 py-3 text-left", fundTxnId === f.txnId && "bg-brand-soft")}>
                <span><span className="block font-medium">{f.name ?? f.txn.counterpartyName ?? fundTypeLabel(f.type)}</span><span className="block text-xs text-muted">{f.contract?.name ?? shortDate(f.txn.date)}</span></span>
                <span className="text-sm"><Amount paise={f.remaining} className="font-semibold" /> <span className="text-xs text-muted">left</span></span>
              </button>
            ))}
          </div>
          {fundTxnId && <Field label="Amount from this fund (₹)"><Input inputMode="decimal" value={linkAmount} onChange={(e) => /^\d*(\.\d{0,2})?$/.test(e.target.value) && setLinkAmount(e.target.value)} /></Field>}
          <Button full size="lg" disabled={!fundTxnId || !linkAmount || Number(linkAmount) <= 0 || !types || linkM.isPending}
            onClick={() => linkM.mutate(undefined as never, { onSuccess: () => { toast("Linked to fund"); setMode("view"); }, onError: err })}>Link</Button>
          <button className="w-full py-2 text-sm font-semibold text-muted" onClick={() => setMode("view")}>Back</button>
        </div>
      )}

      {txn && mode === "edit" && <EditTxn key={txn.id} txn={txn} detail={detail} onDone={() => setMode("view")} />}

      {txn && mode === "void" && (
        <div className="space-y-3">
          <Field label="Reason"><Input value={reason} onChange={(e) => setReason(e.target.value)} autoFocus /></Field>
          <Button full variant="danger" disabled={reason.trim().length < 3 || voidM.isPending} onClick={() => voidM.mutate(undefined as never, { onSuccess: () => { toast("Deleted"); close(); }, onError: err })}>Delete entry</Button>
        </div>
      )}
    </Sheet>
  );
}


/** Edit the details of an entry nothing depends on. The amount can change only while nothing is linked to it. */
function EditTxn({ txn, detail, onDone }: { txn: Txn; detail: TxnDetail | undefined; onDone: () => void }) {
  const [note, setNote] = useState(txn.note ?? "");
  const [party, setParty] = useState(txn.counterpartyName ?? "");
  const [categoryId, setCategoryId] = useState<string | null>(txn.category?.id ?? null);
  const [siteId, setSiteId] = useState<string | null | undefined>(detail?.siteId);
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
      if (categoryId !== (txn.category?.id ?? null)) body.categoryId = categoryId;
      if ((siteId ?? null) !== (detail?.siteId ?? null)) body.siteId = siteId ?? null;
      if (!amountLocked && toPaise(amount) !== BigInt(txn.amount)) body.amount = toPaise(amount).toString();
    }
    if (Object.keys(body).length === 0) { onDone(); return; }
    m.mutate(body, { onSuccess: () => { toast("Saved"); onDone(); }, onError: (e) => toast(e instanceof ApiError ? e.message : "Could not save", { tone: "error" }) });
  }

  return (
    <div className="space-y-5">
      {!isTransfer && (
        <Field label="Amount (₹)">
          <Input value={amount} inputMode="decimal" disabled={amountLocked} onChange={(e) => /^\d*(\.\d{0,2})?$/.test(e.target.value) && setAmount(e.target.value)} />
        </Field>
      )}
      {!isTransfer && amountLocked && <p className="-mt-3 text-xs text-muted">{detail ? "The amount is locked because this entry is linked to a fund or a purchase. Delete it and enter it again to change the amount." : "Loading…"}</p>}
      {!isTransfer && <Field label={txn.direction === "IN" ? "From" : "Paid to"}><Input value={party} onChange={(e) => setParty(e.target.value)} /></Field>}
      {!isTransfer && <div><p className="mb-2 text-sm font-medium text-muted">Category</p><CategoryPicker value={categoryId ?? ""} onChange={(id) => setCategoryId(id || null)} /></div>}
      {!isTransfer && <div><p className="mb-2 text-sm font-medium text-muted">Site</p><SitePicker value={siteId ?? ""} onChange={(id) => setSiteId(id || null)} /></div>}
      <Field label="Note"><Input value={note} onChange={(e) => setNote(e.target.value)} /></Field>
      <Button full size="lg" disabled={m.isPending || (!isTransfer && (!amount || Number(amount) <= 0))} onClick={save}>Save</Button>
      <button className="w-full py-2 text-sm font-semibold text-muted" onClick={onDone}>Cancel</button>
    </div>
  );
}
