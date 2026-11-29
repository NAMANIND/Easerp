"use client";
import { use, useState } from "react";
import { PayPayableSheet } from "@/features/money/mobile/pay-payable-sheet";
import { VoidReasonSheet } from "@/features/money/mobile/void-reason-sheet";
import { useMoneyMutation, usePayable } from "@/features/money/hooks";
import { api, ApiError } from "@/shared/api-client";
import { shortDate, dateTime } from "@/shared/dates";
import { useMe } from "@/shared/use-me";
import { AppBar } from "@/ui/mobile/app-bar";
import { Badge, ListSkeleton, Row, Section } from "@/ui/mobile/list";
import { Amount } from "@/ui/mobile/money";
import { toast } from "@/ui/mobile/toast";
import { Button } from "@/ui/primitives/button";

/** One credit purchase: what is owed, what was paid and when. */
export default function PayablePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data: p, isLoading } = usePayable(id);
  const { can } = useMe();
  const [paying, setPaying] = useState(false);
  const [voiding, setVoiding] = useState<null | { kind: "payable" } | { kind: "payment"; txnId: string }>(null);
  const voidM = useMoneyMutation((v: { reason: string; target: NonNullable<typeof voiding> }) =>
    v.target.kind === "payable" ? api.post(`/api/v1/payables/${id}/void`, { reason: v.reason }) : api.post(`/api/v1/txns/${v.target.txnId}/void`, { reason: v.reason }));
  const live = (p?.payments ?? []).filter((x) => !x.voidedAt);
  const open = !!p && p.status !== "VOID" && BigInt(p.remaining) > 0n;
  return (
    <>
      <AppBar back title={p?.partyName ?? "Payable"} />
      {isLoading || !p ? <ListSkeleton rows={3} /> : (
        <main className="space-y-5 pb-8">
          <div className="space-y-1 px-5 text-center">
            <p className="text-sm text-muted">{p.status === "PAID" ? "Fully paid" : "Still to pay"}</p>
            <Amount paise={p.remaining} className="block text-4xl font-bold" />
            <p className="text-sm text-muted">Bill <Amount paise={p.amount} /> · Paid <Amount paise={p.paid} /></p>
            <div className="flex justify-center gap-2 pt-1">
              {p.status === "VOID" && <Badge tone="danger">Deleted</Badge>}
              {p.overdue && <Badge tone="danger">Overdue</Badge>}
              {p.status === "PARTIAL" && <Badge tone="warning">Part paid</Badge>}
              {p.status === "PAID" && <Badge tone="success">Paid</Badge>}
            </div>
          </div>
          {open && can("money:add") && <div className="px-4"><Button full size="lg" onClick={() => setPaying(true)}>Pay</Button></div>}
          <Section>
            <Row chevron={false} title="Bought on" trailing={shortDate(p.billDate)} />
            {p.dueDate && <Row chevron={false} title="Due" trailing={shortDate(p.dueDate)} />}
            <Row chevron={false} title="Age" trailing={`${p.ageDays} days`} />
            {p.category && <Row chevron={false} title="Category" trailing={p.category.name} />}
            {p.site && <Row chevron={false} title="Site" trailing={p.site.name} />}
            {p.note && <Row chevron={false} title="Note" trailing={p.note} />}
          </Section>
          <Section title="Payments">
            {p.payments.length === 0 ? <Row chevron={false} title="Nothing paid yet" /> : p.payments.map((x) => (
              <Row key={x.id} onClick={!x.voidedAt && can("money:void") ? () => setVoiding({ kind: "payment", txnId: x.id }) : undefined} chevron={false}
                title={<span className={x.voidedAt ? "text-muted line-through" : ""}>{dateTime(x.date, x.createdAt)}</span>} subtitle={x.account.name + (x.voidedAt ? " · deleted" : "")}
                trailing={<span className={x.voidedAt ? "opacity-40" : ""}><Amount paise={x.amount} tone="out" className="font-semibold" /></span>} />
            ))}
          </Section>
          {live.length > 0 && can("money:void") && <p className="px-5 text-xs text-muted">Tap a payment to void it.</p>}
          {p.status !== "VOID" && live.length === 0 && can("money:void") && <div className="px-4"><Button full variant="dangerOutline" onClick={() => setVoiding({ kind: "payable" })}>Delete this purchase</Button></div>}
        </main>
      )}
      <PayPayableSheet payable={p ?? null} open={paying} onClose={() => setPaying(false)} />
      <VoidReasonSheet open={!!voiding} title={voiding?.kind === "payable" ? "Delete this purchase" : "Delete this payment"} busy={voidM.isPending} onClose={() => setVoiding(null)}
        onConfirm={(reason) => voiding && voidM.mutate({ reason, target: voiding }, { onSuccess: () => { toast("Deleted"); setVoiding(null); }, onError: (e) => toast(e instanceof ApiError ? e.message : "Failed", { tone: "error" }) })} />
    </>
  );
}
