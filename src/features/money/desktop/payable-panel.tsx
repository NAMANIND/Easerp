"use client";
import { useState } from "react";
import { api, ApiError } from "@/shared/api-client";
import { shortDate, dateTime } from "@/shared/dates";
import { useMe } from "@/shared/use-me";
import { Amount } from "@/ui/mobile/money";
import { toast } from "@/ui/mobile/toast";
import { Button } from "@/ui/primitives/button";
import { DField, DInput } from "@/ui/desktop/controls";
import { Tag } from "@/ui/desktop/money-chips";
import { DetailList, SidePanel } from "@/ui/desktop/money-side-panel";
import { useMoneyMutation, usePayable } from "../hooks";
import { PayPayableModal } from "./pay-payable-modal";

type Target = { kind: "payable" } | { kind: "payment"; txnId: string };

/** One credit purchase: what is owed, its payments (void one), pay, or void the purchase. */
export function PayablePanel({ id, onClose }: { id: string | null; onClose: () => void }) {
  return <SidePanel open={!!id} onClose={onClose} title="Credit purchase">{id && <Body key={id} id={id} />}</SidePanel>;
}

function Body({ id }: { id: string }) {
  const { data: p, isLoading } = usePayable(id);
  const { can } = useMe();
  const [paying, setPaying] = useState(false);
  const [voiding, setVoiding] = useState<Target | null>(null);
  const [reason, setReason] = useState("");
  const voidM = useMoneyMutation((v: { reason: string; target: Target }) => v.target.kind === "payable" ? api.post(`/api/v1/payables/${id}/void`, { reason: v.reason }) : api.post(`/api/v1/txns/${v.target.txnId}/void`, { reason: v.reason }));
  if (isLoading || !p) return <p className="text-sm text-muted">Loading…</p>;
  const live = p.payments.filter((x) => !x.voidedAt);
  const open = p.status !== "VOID" && BigInt(p.remaining) > 0n;
  return (
    <>
      <div>
        <p className="text-sm text-muted">{p.partyName}</p>
        <Amount paise={p.remaining} className="block text-4xl font-bold" />
        <p className="mt-1 text-sm text-muted">{p.status === "PAID" ? "Fully paid" : "still to pay"} · bill <Amount paise={p.amount} /> · paid <Amount paise={p.paid} /></p>
        <div className="mt-2 flex gap-2">{p.status === "VOID" && <Tag tone="danger">Deleted</Tag>}{p.overdue && <Tag tone="danger">Overdue</Tag>}{p.status === "PARTIAL" && <Tag tone="warning">Part paid</Tag>}{p.status === "PAID" && <Tag tone="success">Paid</Tag>}</div>
      </div>
      {open && can("money:add") && <Button size="sm" onClick={() => setPaying(true)}>Pay</Button>}
      <DetailList rows={[["Bought on", shortDate(p.billDate)], ["Due", p.dueDate ? shortDate(p.dueDate) : null], ["Age", `${p.ageDays} days`], ["Category", p.category?.name], ["Site", p.site?.name], ["Note", p.note]]} />
      <div className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted">Payments</p>
        {p.payments.length === 0 ? <p className="rounded-lg bg-surface px-4 py-3 text-sm text-muted">Nothing paid yet.</p> : (
          <ul className="divide-y divide-border rounded-lg border border-border text-sm">
            {p.payments.map((x) => (
              <li key={x.id} className="flex items-center justify-between gap-3 px-4 py-2.5">
                <span className={x.voidedAt ? "text-muted line-through" : ""}>{dateTime(x.date, x.createdAt)} <span className="text-xs text-muted">· {x.account.name}{x.voidedAt ? " · deleted" : ""}</span></span>
                <span className="flex items-center gap-3"><Amount paise={x.amount} tone="out" className={x.voidedAt ? "font-semibold opacity-40" : "font-semibold"} />
                  {!x.voidedAt && can("money:void") && <button className="text-xs font-semibold text-danger" onClick={() => setVoiding({ kind: "payment", txnId: x.id })}>Delete</button>}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
      {p.status !== "VOID" && live.length === 0 && can("money:void") && !voiding && <Button size="sm" variant="dangerOutline" onClick={() => setVoiding({ kind: "payable" })}>Delete this purchase</Button>}
      {voiding && (
        <div className="space-y-3 rounded-lg border border-border p-4">
          <DField label={voiding.kind === "payable" ? "Reason for deleting the purchase" : "Reason for deleting this payment"}><DInput value={reason} onChange={(e) => setReason(e.target.value)} autoFocus /></DField>
          <div className="flex gap-2"><Button size="sm" variant="danger" disabled={reason.trim().length < 3 || voidM.isPending} onClick={() => voidM.mutate({ reason, target: voiding }, { onSuccess: () => { toast("Deleted"); setVoiding(null); setReason(""); }, onError: (e) => toast(e instanceof ApiError ? e.message : "Failed", { tone: "error" }) })}>Delete</Button><Button size="sm" variant="ghost" onClick={() => setVoiding(null)}>Cancel</Button></div>
        </div>
      )}
      <PayPayableModal payable={paying ? p : null} onClose={() => setPaying(false)} />
    </>
  );
}
