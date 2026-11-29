"use client";
import { SitePicker } from "@/features/money/mobile/pickers";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AlertTriangle } from "lucide-react";
import { useAccounts, useFunds } from "@/features/money/hooks";
import { AUTO, FundPicker, fundChoiceError, fundsParam, type FundChoice } from "@/features/money/mobile/fund-picker";
import { api, ApiError } from "@/shared/api-client";
import { dayLabel, isoDate, shortDate } from "@/shared/dates";
import { toPaise } from "@/shared/money";
import { Amount } from "@/ui/mobile/money";
import { toast } from "@/ui/mobile/toast";
import { Button } from "@/ui/primitives/button";
import { Chip } from "@/ui/primitives/chip";
import { DField, DInput, DTextarea, Toggle } from "@/ui/desktop/controls";
import { Modal } from "@/ui/desktop/page";
import { RecordActions } from "@/ui/record-actions";
import { MarkSegment, RupeeInput, Stepper, type Mark } from "@/ui/desktop/payroll-bits";
import { useLedger, usePayrollMutation } from "../hooks";
import type { AttendanceStatus, Ledger, MonthDay, PayCycle, WorkerDetail } from "../types";

const errMsg = (e: unknown) => (e instanceof ApiError ? (e.fields ? Object.values(e.fields)[0]! : e.message) : "Something went wrong");
const rupeesOf = (p: bigint) => (Number(p) / 100).toString();
const Label = ({ children }: { children: React.ReactNode }) => <p className="mb-1.5 text-sm font-medium">{children}</p>;

interface Base { workerId: string; name: string; open: boolean; onClose: () => void }

/** Account chips for money that leaves the business (defaults to cash). */
function useAccountChoice() {
  const { data: accounts } = useAccounts();
  const [picked, setPicked] = useState("");
  const account = picked || accounts?.find((a) => a.kind === "CASH")?.id || accounts?.[0]?.id || "";
  const chips = (<div><Label>Paid with</Label><div className="flex flex-wrap gap-2">{accounts?.map((a) => <Chip key={a.id} className="h-8 px-3 text-[13px]" active={account === a.id} onClick={() => setPicked(a.id)}>{a.name}</Chip>)}</div></div>);
  return { account, chips };
}

// ── advance ─────────────────────────────────────────────────────────────────
export function AdvanceDialog({ workerId, name, open, onClose }: Base) {
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [funds, setFunds] = useState<FundChoice>(AUTO);
  const { data: activeFunds } = useFunds("active");
  const { account, chips } = useAccountChoice();
  const fundError = fundChoiceError(funds, amount, activeFunds);
  const m = usePayrollMutation(() => api.post(`/api/v1/workers/${workerId}/advances`, { amount: toPaise(amount).toString(), note: note || undefined, accountId: account || undefined, funds: fundsParam(funds) }));
  const submit = () => m.mutate(undefined as never, { onSuccess: () => { toast("Advance recorded"); setAmount(""); setNote(""); setFunds(AUTO); onClose(); }, onError: (e) => toast(errMsg(e), { tone: "error" }) });
  return (
    <Modal open={open} onClose={onClose} title={`Advance to ${name}`}>
      <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); if (amount && !fundError) submit(); }}>
        <DField label="Amount"><RupeeInput value={amount} onChange={setAmount} autoFocus /></DField>
        <DField label="Note (optional)"><DInput value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. asked for money today" /></DField>
        <FundPicker amount={amount} choice={funds} onChange={setFunds} accountId={account} />
        {fundError && <p role="alert" className="text-sm text-danger">{fundError}</p>}
        {chips}
        <p className="text-xs text-muted">It is taken off the next payout automatically.</p>
        <div className="flex justify-end gap-2"><Button type="button" variant="ghost" size="sm" onClick={onClose}>Cancel</Button><Button size="sm" disabled={!amount || Number(amount) <= 0 || !!fundError || m.isPending}>Give advance</Button></div>
      </form>
    </Modal>
  );
}

// ── bonus ───────────────────────────────────────────────────────────────────
const KINDS = [["FESTIVAL", "Festival"], ["PERFORMANCE", "Performance"], ["ATTENDANCE", "Attendance"], ["OTHER", "Other"]] as const;
export function BonusDialog({ workerId, name, open, onClose }: Base) {
  const [amount, setAmount] = useState("");
  const [kind, setKind] = useState<(typeof KINDS)[number][0]>("FESTIVAL");
  const [payNow, setPayNow] = useState(false);
  const [funds, setFunds] = useState<FundChoice>(AUTO);
  const { data: activeFunds } = useFunds("active");
  const { account, chips } = useAccountChoice();
  const fundError = payNow ? fundChoiceError(funds, amount, activeFunds) : null;
  const m = usePayrollMutation(() => api.post<{ payout?: { slipNo: string } }>(`/api/v1/workers/${workerId}/bonuses`, {
    amount: toPaise(amount).toString(), bonusKind: kind,
    ...(payNow ? { payNow: true, accountId: account || undefined, funds: fundsParam(funds) } : {}),
  }));
  const submit = () => m.mutate(undefined as never, { onSuccess: (r) => { toast(r?.payout ? `Bonus paid · slip ${r.payout.slipNo}` : "Bonus added"); setAmount(""); setPayNow(false); setFunds(AUTO); onClose(); }, onError: (er) => toast(errMsg(er), { tone: "error" }) });
  return (
    <Modal open={open} onClose={onClose} title={`Bonus for ${name}`}>
      <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); if (amount && !fundError) submit(); }}>
        <DField label="Amount"><RupeeInput value={amount} onChange={setAmount} autoFocus /></DField>
        <div><Label>Kind</Label><div className="flex flex-wrap gap-2">{KINDS.map(([v, l]) => <Chip key={v} className="h-8 px-3 text-[13px]" active={kind === v} onClick={() => setKind(v)}>{l}</Chip>)}</div></div>
        <div className="flex items-center justify-between rounded-lg border border-border px-3 py-2.5">
          <div><p className="text-sm font-medium">Pay it now</p><p className="text-xs text-muted">{payNow ? "Hand it over today. A pay slip is made and the balance stays the same." : "Off: it waits and is paid with the next payout."}</p></div>
          <Toggle checked={payNow} onChange={setPayNow} label="Pay it now" />
        </div>
        {payNow && (
          <>
            <FundPicker amount={amount} choice={funds} onChange={setFunds} accountId={account} />
            {fundError && <p role="alert" className="text-sm text-danger">{fundError}</p>}
            {chips}
          </>
        )}
        <div className="flex justify-end gap-2"><Button type="button" variant="ghost" size="sm" onClick={onClose}>Cancel</Button><Button size="sm" disabled={!amount || Number(amount) <= 0 || !!fundError || m.isPending}>{payNow ? "Add and pay bonus" : "Add bonus"}</Button></div>
      </form>
    </Modal>
  );
}

// ── correction ──────────────────────────────────────────────────────────────
export function CorrectionDialog({ workerId, name, open, onClose }: Base) {
  const [amount, setAmount] = useState("");
  const [dir, setDir] = useState<"add" | "reduce">("add");
  const [reason, setReason] = useState("");
  const m = usePayrollMutation(() => api.post(`/api/v1/workers/${workerId}/corrections`, { amount: ((dir === "reduce" ? -1n : 1n) * toPaise(amount)).toString(), reason }));
  return (
    <Modal open={open} onClose={onClose} title={`Correction for ${name}`}>
      <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); if (amount && reason.trim().length >= 3) m.mutate(undefined as never, { onSuccess: () => { toast("Correction added"); setAmount(""); setReason(""); onClose(); }, onError: (er) => toast(errMsg(er), { tone: "error" }) }); }}>
        <div className="flex gap-2"><Chip className="h-8 px-3 text-[13px]" active={dir === "add"} onClick={() => setDir("add")}>Owe more</Chip><Chip className="h-8 px-3 text-[13px]" active={dir === "reduce"} onClick={() => setDir("reduce")}>Owe less</Chip></div>
        <DField label="Amount"><RupeeInput value={amount} onChange={setAmount} autoFocus /></DField>
        <DField label="Reason (required)"><DInput value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Why is this needed?" /></DField>
        <div className="flex justify-end gap-2"><Button type="button" variant="ghost" size="sm" onClick={onClose}>Cancel</Button><Button size="sm" disabled={!amount || Number(amount) <= 0 || reason.trim().length < 3 || m.isPending}>Add correction</Button></div>
      </form>
    </Modal>
  );
}

// ── cash returned ───────────────────────────────────────────────────────────
export function CashReturnedDialog({ workerId, name, open, onClose }: Base) {
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const m = usePayrollMutation(() => api.post(`/api/v1/workers/${workerId}/cash-returned`, { amount: toPaise(amount).toString(), note: note || undefined }));
  return (
    <Modal open={open} onClose={onClose} title={`Cash returned by ${name}`}>
      <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); if (amount) m.mutate(undefined as never, { onSuccess: () => { toast("Recorded"); setAmount(""); setNote(""); onClose(); }, onError: (er) => toast(errMsg(er), { tone: "error" }) }); }}>
        <DField label="Amount"><RupeeInput value={amount} onChange={setAmount} autoFocus /></DField>
        <DField label="Note (optional)"><DInput value={note} onChange={(e) => setNote(e.target.value)} /></DField>
        <p className="text-xs text-muted">Recorded in the statement. No money entry is created.</p>
        <div className="flex justify-end gap-2"><Button type="button" variant="ghost" size="sm" onClick={onClose}>Cancel</Button><Button size="sm" disabled={!amount || Number(amount) <= 0 || m.isPending}>Save</Button></div>
      </form>
    </Modal>
  );
}

// ── payout ──────────────────────────────────────────────────────────────────
const MODES = [["CASH", "Cash"], ["UPI", "UPI"], ["BANK", "Bank"]] as const;
/** Pay out what is due, the full balance or a custom amount. Loads the worker's balance itself when not given. */
export function PayoutDialog({ workerId, name, open, onClose, summary }: Base & { summary?: Ledger["summary"] }) {
  const router = useRouter();
  const loaded = useLedger(workerId).data?.summary;
  const sum = summary ?? loaded;
  const [choice, setChoice] = useState<"due" | "full" | "custom">("due");
  const [custom, setCustom] = useState("");
  const [mode, setMode] = useState<(typeof MODES)[number][0]>("CASH");
  const [funds, setFunds] = useState<FundChoice>(AUTO);
  const { data: activeFunds } = useFunds("active");
  const { account, chips } = useAccountChoice();
  const due = BigInt(sum?.suggested.due ?? "0");
  const full = BigInt(sum?.suggested.full ?? "0");
  const amount = choice === "custom" ? custom : rupeesOf(choice === "due" ? due : full);
  const fundError = fundChoiceError(funds, amount, activeFunds);
  const m = usePayrollMutation(() => api.post<{ payout: { id: string; slipNo: string } }>(`/api/v1/workers/${workerId}/payouts`, {
    mode: choice, payMode: mode, accountId: account || undefined, funds: fundsParam(funds), ...(choice === "custom" ? { amount: toPaise(custom).toString() } : {}),
  }));
  const options = [{ id: "due" as const, label: "Pay what's due", hint: "Days whose pay period has ended", value: due }, { id: "full" as const, label: "Pay full balance", hint: "Includes upcoming days", value: full }];
  const disabled = m.isPending || !!fundError || (choice === "custom" ? !custom || Number(custom) <= 0 : choice === "due" ? due <= 0n : full <= 0n);
  return (
    <Modal open={open} onClose={onClose} title={`Pay ${name}`} width="max-w-xl">
      <div className="space-y-5">
        <div className="grid gap-2 sm:grid-cols-3">
          {options.map((o) => (
            <button key={o.id} type="button" onClick={() => setChoice(o.id)} aria-pressed={choice === o.id} className={`rounded-xl border p-3 text-left ${choice === o.id ? "border-brand bg-brand-soft" : "border-border hover:bg-surface"}`}>
              <p className="text-sm font-medium">{o.label}</p><Amount paise={o.value} className="text-lg font-semibold" /><p className="text-xs text-muted">{o.hint}</p>
            </button>
          ))}
          <button type="button" onClick={() => setChoice("custom")} aria-pressed={choice === "custom"} className={`rounded-xl border p-3 text-left ${choice === "custom" ? "border-brand bg-brand-soft" : "border-border hover:bg-surface"}`}>
            <p className="text-sm font-medium">Custom amount</p><p className="mt-1 text-xs text-muted">Part payment is fine</p>
          </button>
        </div>
        {choice === "custom" && <DField label="Amount"><RupeeInput value={custom} onChange={setCustom} autoFocus /></DField>}
        <FundPicker amount={amount} choice={funds} onChange={setFunds} accountId={account} />
        {fundError && <p role="alert" className="text-sm text-danger">{fundError}</p>}
        <div className="grid gap-4 sm:grid-cols-2">
          <div><Label>Payment mode</Label><div className="flex gap-2">{MODES.map(([v, l]) => <Chip key={v} className="h-8 px-3 text-[13px]" active={mode === v} onClick={() => setMode(v)}>{l}</Chip>)}</div></div>
          {chips}
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" size="sm" onClick={onClose}>Cancel</Button>
          <Button size="sm" disabled={disabled} onClick={() => m.mutate(undefined as never, { onSuccess: (r) => { toast(`Paid · slip ${r.payout.slipNo}`); onClose(); router.push(`/payroll/slips/${r.payout.id}`); }, onError: (e) => toast(errMsg(e), { tone: "error" }) })}>Pay now</Button>
        </div>
      </div>
    </Modal>
  );
}

// ── void ────────────────────────────────────────────────────────────────────
export function VoidDialog({ entryId, open, onClose }: { entryId: string | null; open: boolean; onClose: () => void }) {
  const [reason, setReason] = useState("");
  const m = usePayrollMutation(() => api.post(`/api/v1/payroll/ledger/${entryId}/void`, { reason }));
  return (
    <Modal open={open} onClose={onClose} title="Delete this entry" width="max-w-md">
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (reason.trim().length >= 3) m.mutate(undefined as never, { onSuccess: () => { toast("Deleted"); setReason(""); onClose(); }, onError: (er) => toast(errMsg(er), { tone: "error" }) }); }}>
        <p className="text-sm text-muted">It stays visible, struck through, and no longer counts toward the balance.</p>
        <DField label="Reason"><DInput value={reason} onChange={(e) => setReason(e.target.value)} autoFocus /></DField>
        <div className="flex justify-end gap-2"><Button type="button" variant="ghost" size="sm" onClick={onClose}>Cancel</Button><Button variant="danger" size="sm" disabled={reason.trim().length < 3 || m.isPending}>Delete entry</Button></div>
      </form>
    </Modal>
  );
}

// ── edit worker ─────────────────────────────────────────────────────────────
export function EditWorkerDialog({ worker, open, onClose }: { worker: WorkerDetail; open: boolean; onClose: () => void }) {
  const [f, setF] = useState({ name: worker.name, phone: worker.phone ?? "", address: worker.address ?? "", joinedOn: worker.joinedOn?.slice(0, 10) ?? "", payMode: worker.payMode ?? "", notes: worker.notes ?? "" });
  const m = usePayrollMutation(() => api.patch(`/api/v1/workers/${worker.id}`, { name: f.name.trim(), phone: f.phone.trim() || null, address: f.address.trim() || null, joinedOn: f.joinedOn || null, payMode: f.payMode || null, notes: f.notes.trim() || null }));
  return (
    <Modal open={open} onClose={onClose} title="Edit details">
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (f.name.trim()) m.mutate(undefined as never, { onSuccess: () => { toast("Saved"); onClose(); }, onError: (er) => toast(errMsg(er), { tone: "error" }) }); }}>
        <div className="grid gap-4 sm:grid-cols-2">
          <DField label="Name"><DInput value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} autoFocus /></DField>
          <DField label="Phone"><DInput value={f.phone} inputMode="tel" onChange={(e) => setF({ ...f, phone: e.target.value })} /></DField>
          <DField label="Joined on"><DInput type="date" value={f.joinedOn} onChange={(e) => setF({ ...f, joinedOn: e.target.value })} /></DField>
          <div><Label>Usual payment mode</Label><div className="flex gap-2">{(["CASH", "UPI", "BANK"] as const).map((v) => <Chip key={v} className="h-8 px-3 text-[13px]" active={f.payMode === v} onClick={() => setF({ ...f, payMode: f.payMode === v ? "" : v })}>{v === "CASH" ? "Cash" : v}</Chip>)}</div></div>
        </div>
        <DField label="Address"><DTextarea rows={2} value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} /></DField>
        <DField label="Notes"><DTextarea rows={2} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></DField>
        <div className="flex justify-end gap-2"><Button type="button" variant="ghost" size="sm" onClick={onClose}>Cancel</Button><Button size="sm" disabled={!f.name.trim() || m.isPending}>Save</Button></div>
      </form>
    </Modal>
  );
}

// ── mark left / bring back ──────────────────────────────────────────────────
export function LeftDialog({ worker, open, onClose }: { worker: WorkerDetail; open: boolean; onClose: () => void }) {
  const left = !!worker.leftOn;
  const balance = BigInt(worker.balance);
  const m = usePayrollMutation(() => api.patch(`/api/v1/workers/${worker.id}`, { left: !left }));
  const remove = usePayrollMutation(() => api.delete(`/api/v1/workers/${worker.id}`));
  const router = useRouter();
  return (
    <Modal open={open} onClose={onClose} title={left ? "Bring back" : "Mark as left"} width="max-w-md">
      <div className="space-y-4">
        {left ? <p className="text-sm text-muted">{worker.name} left on {shortDate(worker.leftOn!)}. They will appear in lists and attendance again.</p> : (
          <>
            <p className="text-sm text-muted">{worker.name} will be hidden from attendance and the main list. Their record stays.</p>
            {balance !== 0n && (
              <p className="flex items-start gap-2 rounded-lg bg-amber-50 px-3 py-2.5 text-sm text-warning"><AlertTriangle size={16} className="mt-0.5 shrink-0" />
                {balance > 0n ? <span>Still owed to them: <Amount paise={balance} className="font-semibold" />. Pay it out first.</span> : <span>They still owe an advance of <Amount paise={(-balance).toString()} className="font-semibold" />.</span>}
              </p>
            )}
          </>
        )}
        <RecordActions noun="worker" busy={m.isPending} onDelete={async () => { await remove.mutateAsync(undefined as never); onClose(); router.replace("/payroll/workers"); }} />
        <div className="flex justify-end gap-2"><Button variant="ghost" size="sm" onClick={onClose}>Cancel</Button>
          <Button size="sm" variant={left ? "primary" : "danger"} disabled={m.isPending} onClick={() => m.mutate(undefined as never, { onSuccess: () => { toast(left ? "Worker is back" : "Marked as left"); onClose(); }, onError: (e) => toast(errMsg(e), { tone: "error" }) })}>{left ? "Bring back" : "Mark as left"}</Button></div>
      </div>
    </Modal>
  );
}

// ── site assignment ─────────────────────────────────────────────────────────
const CYCLES: [PayCycle, string][] = [["DAILY", "Daily"], ["WEEKLY", "Weekly"], ["MONTHLY", "Monthly"]];
export function SiteDialog({ workerId, siteId, current, open, onClose }: { workerId: string; siteId?: string; open: boolean; onClose: () => void; current?: { siteName: string; cycle: PayCycle; ratePerDay: string | null; active: boolean } }) {
  const [site, setSite] = useState(siteId ?? "");
  const [cycle, setCycle] = useState<PayCycle>(current?.cycle ?? "DAILY");
  const [rate, setRate] = useState(current?.ratePerDay ? String(Number(current.ratePerDay) / 100) : "");
  const [from, setFrom] = useState(isoDate());
  const isNew = !current;
  const m = usePayrollMutation((active: boolean) => api.put(`/api/v1/workers/${workerId}/sites`, { sites: [{ siteId: site, cycle, active, ...(rate && active ? { ratePerDay: toPaise(rate).toString(), effectiveFrom: from } : {}) }] }));
  const run = (active: boolean, done: string) => m.mutate(active, { onSuccess: () => { toast(done); onClose(); }, onError: (e) => toast(errMsg(e), { tone: "error" }) });
  return (
    <Modal open={open} onClose={onClose} title={isNew ? (siteId ? "Add to this site" : "Add a site") : current.siteName} width="max-w-md">
      <div className="space-y-4">
        {isNew && !siteId && <div><span className="mb-1.5 block text-sm font-medium">Site</span><SitePicker dense value={site} onChange={setSite} /></div>}
        <div><Label>Paid</Label><div className="flex gap-2">{CYCLES.map(([v, l]) => <Chip key={v} className="h-8 px-3 text-[13px]" active={cycle === v} onClick={() => setCycle(v)}>{l}</Chip>)}</div></div>
        <div className="grid gap-4 sm:grid-cols-2">
          <DField label="Rate per day (optional)" hint="Leave empty if the pay is different each day. You enter it when marking attendance."><RupeeInput value={rate} onChange={setRate} /></DField>
          {!isNew && <DField label="New rate applies from"><DInput type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></DField>}
        </div>
        {!isNew && <p className="text-xs text-muted">Earlier days keep their old rate, so past pay never changes.</p>}
        <div className="flex items-center justify-between gap-2">
          {!isNew ? <button disabled={m.isPending} onClick={() => run(false, "Removed from site")} className="text-sm font-semibold text-danger">Remove from this site</button> : <span />}
          <div className="flex gap-2"><Button variant="ghost" size="sm" onClick={onClose}>Cancel</Button><Button size="sm" disabled={!site || m.isPending} onClick={() => run(true, isNew ? "Site added" : "Saved")}>{isNew ? "Add site" : "Save"}</Button></div>
        </div>
      </div>
    </Modal>
  );
}

// ── add worker ──────────────────────────────────────────────────────────────
export function AddWorkerDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [siteId, setSiteId] = useState("");
  const [cycle, setCycle] = useState<PayCycle>("DAILY");
  const [rate, setRate] = useState("");
  const m = usePayrollMutation(() => api.post<{ id: string }>("/api/v1/workers", { name: name.trim(), phone: phone || undefined, sites: siteId ? [{ siteId, cycle, ...(Number(rate) > 0 ? { ratePerDay: toPaise(rate).toString() } : {}) }] : [] }));
  const valid = name.trim().length > 0;
  return (
    <Modal open={open} onClose={onClose} title="Add worker">
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (valid) m.mutate(undefined as never, { onSuccess: (w) => { toast("Worker added"); onClose(); router.push(`/payroll/workers/${(w as { id: string }).id}`); }, onError: (er) => toast(errMsg(er), { tone: "error" }) }); }}>
        <div className="grid gap-4 sm:grid-cols-2">
          <DField label="Name"><DInput value={name} onChange={(e) => setName(e.target.value)} autoFocus /></DField>
          <DField label="Phone (optional)"><DInput value={phone} inputMode="tel" onChange={(e) => setPhone(e.target.value)} /></DField>
        </div>
        <div><span className="mb-1.5 block text-sm font-medium">Works at (optional)</span><SitePicker dense value={siteId} onChange={setSiteId} /></div>
        {siteId && (
          <div className="grid gap-4 sm:grid-cols-2">
            <div><Label>Paid</Label><div className="flex gap-2">{CYCLES.map(([v, l]) => <Chip key={v} className="h-8 px-3 text-[13px]" active={cycle === v} onClick={() => setCycle(v)}>{l}</Chip>)}</div></div>
            <DField label="Rate per day (optional)" hint="Leave empty if the pay is different each day. You enter it when marking attendance."><RupeeInput value={rate} onChange={setRate} /></DField>
          </div>
        )}
        <div className="flex justify-end gap-2"><Button type="button" variant="ghost" size="sm" onClick={onClose}>Cancel</Button><Button size="sm" disabled={!valid || m.isPending}>Save worker</Button></div>
      </form>
    </Modal>
  );
}

// ── attendance: one worker, one day ─────────────────────────────────────────
interface AttProps { workerId: string; name: string; date: string; sites: { siteId: string; siteName: string }[]; marks: MonthDay[]; lastPayoutDate: string | null; open: boolean; onClose: () => void }

export function AttendanceEditDialog(props: AttProps) {
  return <AttInner key={`${props.date}-${props.marks.map((m) => m.siteId + m.status).join(",")}-${props.open}`} {...props} />;
}

function AttInner({ workerId, name, date, sites, marks, lastPayoutDate, open, onClose }: AttProps) {
  const [siteId, setSiteId] = useState(marks[0]?.siteId ?? sites[0]?.siteId ?? "");
  const saved = marks.find((m) => m.siteId === siteId);
  const [status, setStatus] = useState<Mark | null>(saved && saved.status !== "PENDING" ? (saved.status as Mark) : null);
  const [overtime, setOvertime] = useState(saved?.overtimeHours ?? 0);
  const [note, setNote] = useState(saved?.note ?? "");
  const pick = (id: string) => { setSiteId(id); const m = marks.find((x) => x.siteId === id); setStatus(m && m.status !== "PENDING" ? (m.status as Mark) : null); setOvertime(m?.overtimeHours ?? 0); setNote(m?.note ?? ""); };
  const m = usePayrollMutation((next: AttendanceStatus) => api.put<{ warnings: { message: string }[] }>("/api/v1/attendance", {
    siteId, date, entries: [{ workerId, status: next, overtimeHours: next === "PRESENT" || next === "HALF" ? overtime || undefined : undefined, note: note.trim() || undefined }],
  }));
  const run = (next: AttendanceStatus, done: string) => m.mutate(next, { onSuccess: (r) => { toast(r.warnings?.[0]?.message ?? done); onClose(); }, onError: (e) => toast(errMsg(e), { tone: "error" }) });
  const beforePayout = !!lastPayoutDate && date <= lastPayoutDate;
  return (
    <Modal open={open} onClose={onClose} title={`${name} · ${dayLabel(date)}`} width="max-w-md">
      <div className="space-y-4">
        {sites.length === 0 && <p className="rounded-lg bg-surface px-3 py-2.5 text-sm text-muted">This worker is not assigned to a site yet. Add a site under Details first.</p>}
        {sites.length > 1 && <div className="flex flex-wrap gap-2">{sites.map((s) => <Chip key={s.siteId} className="h-8 px-3 text-[13px]" active={siteId === s.siteId} onClick={() => pick(s.siteId)}>{s.siteName}</Chip>)}</div>}
        {sites.length === 1 && <p className="text-sm text-muted">{sites[0]!.siteName}</p>}
        <MarkSegment value={status} onChange={setStatus} label="Attendance" />
        {(status === "PRESENT" || status === "HALF") && <div className="flex items-center justify-between"><span className="text-sm text-muted">Overtime hours</span><Stepper value={overtime} onChange={setOvertime} label="overtime" /></div>}
        <DField label="Note (optional)"><DInput value={note} onChange={(e) => setNote(e.target.value)} /></DField>
        {beforePayout && <p className="flex items-start gap-2 rounded-lg bg-amber-50 px-3 py-2.5 text-sm text-warning"><AlertTriangle size={16} className="mt-0.5 shrink-0" />This day is before the last payout ({shortDate(lastPayoutDate!)}). Changing it changes the balance.</p>}
        <div className="flex items-center justify-between gap-2">
          {saved && saved.status !== "PENDING" ? <button disabled={m.isPending} onClick={() => run("PENDING", "Mark removed")} className="text-sm font-semibold text-danger">Remove this mark</button> : <span />}
          <div className="flex gap-2"><Button variant="ghost" size="sm" onClick={onClose}>Cancel</Button><Button size="sm" disabled={!status || !siteId || m.isPending} onClick={() => run(status!, "Saved")}>Save</Button></div>
        </div>
      </div>
    </Modal>
  );
}
