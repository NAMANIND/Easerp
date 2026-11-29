"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, ApiError } from "@/shared/api-client";
import { shortDate } from "@/shared/dates";
import { toPaise } from "@/shared/money";
import { Amount } from "@/ui/mobile/money";
import { toast } from "@/ui/mobile/toast";
import { Button } from "@/ui/primitives/button";
import { SitePicker } from "@/features/money/mobile/pickers";
import { Chip } from "@/ui/primitives/chip";
import { Field, Input } from "@/ui/primitives/input";
import { RecordActions } from "@/ui/record-actions";
import { Sheet } from "@/ui/primitives/sheet";
import { usePayrollMutation } from "../hooks";
import type { PayCycle, WorkerDetail } from "../types";

const errMsg = (e: unknown) => (e instanceof ApiError ? (e.fields ? Object.values(e.fields)[0]! : e.message) : "Could not save");
const area = "w-full rounded-xl border border-border bg-bg px-4 py-3 text-base outline-none focus:border-brand focus:ring-2 focus:ring-brand/20";

/** Edit phone, address, joining date, usual pay mode and notes. */
export function EditWorkerSheet({ worker, open, onClose }: { worker: WorkerDetail; open: boolean; onClose: () => void }) {
  const [f, setF] = useState({ name: worker.name, phone: worker.phone ?? "", address: worker.address ?? "", joinedOn: worker.joinedOn?.slice(0, 10) ?? "", payMode: worker.payMode ?? "", notes: worker.notes ?? "" });
  const m = usePayrollMutation(() => api.patch(`/api/v1/workers/${worker.id}`, {
    name: f.name.trim(), phone: f.phone.trim() || null, address: f.address.trim() || null, joinedOn: f.joinedOn || null, payMode: f.payMode || null, notes: f.notes.trim() || null,
  }));
  return (
    <Sheet open={open} onClose={onClose} title="Edit details">
      <div className="space-y-4">
        <Field label="Name"><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="Phone"><Input value={f.phone} inputMode="tel" onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
        <Field label="Address"><textarea rows={2} value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} className={area} /></Field>
        <Field label="Joined on"><Input type="date" value={f.joinedOn} onChange={(e) => setF({ ...f, joinedOn: e.target.value })} /></Field>
        <div><p className="mb-2 text-sm font-medium text-muted">Usual payment mode</p>
          <div className="flex gap-2">{(["CASH", "UPI", "BANK"] as const).map((v) => <Chip key={v} active={f.payMode === v} onClick={() => setF({ ...f, payMode: f.payMode === v ? "" : v })}>{v === "CASH" ? "Cash" : v === "UPI" ? "UPI" : "Bank"}</Chip>)}</div></div>
        <Field label="Notes"><textarea rows={2} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} className={area} /></Field>
        <Button full size="lg" disabled={!f.name.trim() || m.isPending}
          onClick={() => m.mutate(undefined as never, { onSuccess: () => { toast("Saved"); onClose(); }, onError: (e) => toast(errMsg(e), { tone: "error" }) })}>Save</Button>
      </div>
    </Sheet>
  );
}

/** Mark as Left (warns when money is still owed either way) or bring the worker back. */
export function LeftSheet({ worker, open, onClose }: { worker: WorkerDetail; open: boolean; onClose: () => void }) {
  const left = !!worker.leftOn;
  const balance = BigInt(worker.balance);
  const m = usePayrollMutation(() => api.patch(`/api/v1/workers/${worker.id}`, { left: !left }));
  const remove = usePayrollMutation(() => api.delete(`/api/v1/workers/${worker.id}`));
  const router = useRouter();
  return (
    <Sheet open={open} onClose={onClose} title={left ? "Bring back" : "Mark as left"}>
      <div className="space-y-5">
        {left ? <p className="text-muted">{worker.name} left on {shortDate(worker.leftOn!)}. They will appear in lists and attendance again.</p> : (
          <>
            <p className="text-muted">{worker.name} will be hidden from attendance and the main list. Their record stays.</p>
            {balance !== 0n && (
              <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-warning">
                {balance > 0n ? <>Still owed to them: <Amount paise={balance} className="font-semibold" />. Pay it out first.</> : <>They still owe an advance of <Amount paise={(-balance).toString()} className="font-semibold" />.</>}
              </p>
            )}
          </>
        )}
        <Button full size="lg" variant={left ? "primary" : "danger"} disabled={m.isPending}
          onClick={() => m.mutate(undefined as never, { onSuccess: () => { toast(left ? "Worker is back" : "Marked as left"); onClose(); }, onError: (e) => toast(errMsg(e), { tone: "error" }) })}>
          {left ? "Bring back" : "Mark as left"}
        </Button>
        <RecordActions noun="worker" busy={m.isPending} onDelete={async () => { await remove.mutateAsync(undefined as never); onClose(); router.replace("/payroll/workers"); }} />
      </div>
    </Sheet>
  );
}

const CYCLES: [PayCycle, string][] = [["DAILY", "Daily"], ["WEEKLY", "Weekly"], ["MONTHLY", "Monthly"]];

/** Change a worker's rate (from a chosen date), pay cycle, or remove them from a site. Also adds a new site. */
export function SiteAssignmentSheet({ workerId, siteId, current, open, onClose }: {
  workerId: string; siteId?: string; open: boolean; onClose: () => void;
  current?: { siteName: string; cycle: PayCycle; ratePerDay: string | null; active: boolean };
}) {
  const [site, setSite] = useState(siteId ?? "");
  const [cycle, setCycle] = useState<PayCycle>(current?.cycle ?? "DAILY");
  const [rate, setRate] = useState(current?.ratePerDay ? String(Number(current.ratePerDay) / 100) : "");
  const [from, setFrom] = useState(new Date().toISOString().slice(0, 10));
  const isNew = !current;
  const m = usePayrollMutation((active: boolean) => api.put(`/api/v1/workers/${workerId}/sites`, {
    sites: [{ siteId: site, cycle, active, ...(rate && active ? { ratePerDay: toPaise(rate).toString(), effectiveFrom: from } : {}) }],
  }));
  const run = (active: boolean, done: string) => m.mutate(active, { onSuccess: () => { toast(done); onClose(); }, onError: (e) => toast(errMsg(e), { tone: "error" }) });
  return (
    <Sheet open={open} onClose={onClose} title={isNew ? (siteId ? "Add to this site" : "Add a site") : current.siteName}>
      <div className="space-y-5">
        {isNew && !siteId && (
          <div><p className="mb-2 text-sm font-medium text-muted">Site</p>
            <SitePicker value={site} onChange={setSite} /></div>
        )}
        <div><p className="mb-2 text-sm font-medium text-muted">Paid</p><div className="flex gap-2">{CYCLES.map(([v, l]) => <Chip key={v} active={cycle === v} onClick={() => setCycle(v)}>{l}</Chip>)}</div></div>
        <Field label="Rate per day (₹), optional"><Input value={rate} inputMode="decimal" onChange={(e) => /^\d*(\.\d{0,2})?$/.test(e.target.value) && setRate(e.target.value)} /></Field>
        {!isNew && <Field label="New rate applies from"><Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></Field>}
        {!isNew && <p className="-mt-2 text-xs text-muted">Earlier days keep their old rate, so past pay never changes.</p>}
        <Button full size="lg" disabled={!site || m.isPending} onClick={() => run(true, isNew ? "Site added" : "Saved")}>{isNew ? "Add site" : "Save"}</Button>
        {!isNew && <button disabled={m.isPending} onClick={() => run(false, "Removed from site")} className="w-full py-2 text-sm font-semibold text-danger">Remove from this site</button>}
      </div>
    </Sheet>
  );
}
