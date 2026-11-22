"use client";
import { useState } from "react";
import { useAccounts, useMoneyMutation, usePayables } from "@/features/money/hooks";
import type { Payable } from "@/features/money/types";
import { api, ApiError } from "@/shared/api-client";
import { isoDate, shortDate } from "@/shared/dates";
import { toPaise } from "@/shared/money";
import { AppBar } from "@/ui/mobile/app-bar";
import { Badge, EmptyState, ListSkeleton, Row, Section } from "@/ui/mobile/list";
import { Amount } from "@/ui/mobile/money";
import { toast } from "@/ui/mobile/toast";
import { Button } from "@/ui/primitives/button";
import { Chip } from "@/ui/primitives/chip";
import { AmountInput } from "@/ui/primitives/input";
import { Sheet } from "@/ui/primitives/sheet";

export default function PayablesPage() {
  const { data, isLoading } = usePayables();
  const [pay, setPay] = useState<Payable | null>(null);
  return (
    <>
      <AppBar back title="To pay" />
      <main className="space-y-4">
        {isLoading ? <ListSkeleton /> : !data?.length ? <EmptyState title="Nothing to pay" hint="Credit purchases you add with “Pay later” show up here." /> : (
          <Section>
            {data.map((p) => (
              <Row key={p.id} onClick={() => setPay(p)} chevron={false} title={p.partyName}
                subtitle={<>{p.category?.name ?? "Purchase"} · {p.ageDays}d {p.overdue && <Badge tone="danger">Overdue</Badge>} {p.status === "PARTIAL" && <Badge tone="warning">Part paid</Badge>}</>}
                trailing={<div><Amount paise={p.remaining} className="font-semibold" /><p className="text-xs text-muted">of <Amount paise={p.amount} /></p></div>} />
            ))}
          </Section>
        )}
      </main>
      <PaySheet payable={pay} onClose={() => setPay(null)} />
    </>
  );
}

function PaySheet({ payable, onClose }: { payable: Payable | null; onClose: () => void }) {
  const { data: accounts } = useAccounts();
  const [accountId, setAccountId] = useState("");
  const [amount, setAmount] = useState("");
  const acc = accountId || accounts?.[0]?.id || "";
  const value = amount || (payable ? (Number(payable.remaining) / 100).toFixed(2).replace(/\.00$/, "") : "");
  const m = useMoneyMutation(() => api.post(`/api/v1/payables/${payable!.id}/pay`, { amount: toPaise(value).toString(), date: isoDate(), accountId: acc }));
  return (
    <Sheet open={!!payable} onClose={onClose} title={payable ? `Pay ${payable.partyName}` : ""}>
      {payable && (
        <div className="space-y-5">
          <p className="text-sm text-muted">Remaining <Amount paise={payable.remaining} className="font-semibold text-ink" /> · part payment is fine</p>
          <AmountInput value={value} onChange={setAmount} autoFocus />
          <div className="flex flex-wrap gap-2">{accounts?.map((a) => <Chip key={a.id} active={acc === a.id} onClick={() => setAccountId(a.id)}>{a.name}</Chip>)}</div>
          <Button full size="lg" disabled={!value || Number(value) <= 0 || m.isPending}
            onClick={() => m.mutate(undefined as never, { onSuccess: () => { toast("Payment recorded"); setAmount(""); onClose(); }, onError: (e) => toast(e instanceof ApiError ? e.message : "Failed", { tone: "error" }) })}>
            Pay now
          </Button>
        </div>
      )}
    </Sheet>
  );
}
