"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useSites, usePayrollMutation } from "@/features/payroll/hooks";
import type { PayCycle } from "@/features/payroll/types";
import { api, ApiError } from "@/shared/api-client";
import { toPaise } from "@/shared/money";
import { AppBar } from "@/ui/mobile/app-bar";
import { toast } from "@/ui/mobile/toast";
import { Button } from "@/ui/primitives/button";
import { Chip } from "@/ui/primitives/chip";
import { Field, Input } from "@/ui/primitives/input";

const CYCLES: [PayCycle, string][] = [["DAILY", "Daily"], ["WEEKLY", "Weekly"], ["MONTHLY", "Monthly"]];

/** Add worker: name, phone, first site with pay cycle and daily rate. */
export default function NewWorker() {
  const router = useRouter();
  const { data: sites } = useSites();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [siteId, setSiteId] = useState("");
  const [cycle, setCycle] = useState<PayCycle>("DAILY");
  const [rate, setRate] = useState("");
  const m = usePayrollMutation(() =>
    api.post<{ id: string }>("/api/v1/workers", {
      name, phone: phone || undefined,
      sites: siteId && rate ? [{ siteId, cycle, ratePerDay: toPaise(rate).toString() }] : [],
    }),
  );
  const valid = name.trim().length > 0 && (!siteId || Number(rate) > 0);

  return (
    <>
      <AppBar back title="Add worker" />
      <main className="space-y-5 px-4 pb-32 pt-2">
        <Field label="Name"><Input value={name} onChange={(e) => setName(e.target.value)} autoFocus /></Field>
        <Field label="Phone (optional)"><Input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" /></Field>
        <div className="space-y-2">
          <p className="text-sm font-medium text-muted">Works at</p>
          <div className="flex flex-wrap gap-2">
            {sites?.map((s) => <Chip key={s.id} active={siteId === s.id} onClick={() => setSiteId(siteId === s.id ? "" : s.id)}>{s.name}</Chip>)}
            {sites?.length === 0 && <p className="text-sm text-muted">Add a site in Settings first, or skip for now.</p>}
          </div>
        </div>
        {siteId && (
          <>
            <div className="space-y-2">
              <p className="text-sm font-medium text-muted">Paid</p>
              <div className="flex gap-2">{CYCLES.map(([v, l]) => <Chip key={v} active={cycle === v} onClick={() => setCycle(v)}>{l}</Chip>)}</div>
            </div>
            <Field label="Rate per day (₹)"><Input value={rate} onChange={(e) => /^\d*(\.\d{0,2})?$/.test(e.target.value) && setRate(e.target.value)} inputMode="decimal" /></Field>
          </>
        )}
      </main>
      <div className="pb-safe fixed inset-x-0 bottom-0 z-40 mx-auto max-w-md border-t border-border bg-bg/95 p-4 backdrop-blur">
        <Button full size="lg" disabled={!valid || m.isPending}
          onClick={() => m.mutate(undefined as never, {
            onSuccess: (w) => { toast("Worker added"); router.replace(`/payroll/workers/${(w as { id: string }).id}`); },
            onError: (e) => toast(e instanceof ApiError ? e.message : "Could not add worker", { tone: "error" }),
          })}>
          Save worker
        </Button>
      </div>
    </>
  );
}
