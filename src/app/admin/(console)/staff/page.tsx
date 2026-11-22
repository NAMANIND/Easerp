"use client";
import { useState } from "react";
import { Plus } from "lucide-react";
import { useAdminMe } from "@/features/admin/hooks";
import { useAddStaff, useResetStaffPassword, useSetStaffActive, useStaff, type StaffRow } from "@/features/admin/staff-hooks";
import { ApiError } from "@/shared/api-client";
import { DField, DInput } from "@/ui/desktop/controls";
import { DataTable, Modal, PageHeader, Panel, relTime } from "@/ui/desktop/page";
import { toast } from "@/ui/mobile/toast";
import { Button } from "@/ui/primitives/button";

/** Platform staff: the people who can sign in to this console. */
export default function StaffPage() {
  const { data, isLoading } = useStaff();
  const { data: me } = useAdminMe();
  const setActive = useSetStaffActive();
  const [adding, setAdding] = useState(false);
  const [confirm, setConfirm] = useState<StaffRow | null>(null);
  const [resetting, setResetting] = useState<StaffRow | null>(null);

  return (
    <>
      <PageHeader title="Platform staff" description="Everyone here can open this console and see every client. Keep the list short." actions={<Button size="sm" onClick={() => setAdding(true)}><Plus size={16} />Add staff</Button>} />
      <Panel>
        <DataTable rows={data} loading={isLoading} empty="No staff yet."
          columns={[
            { key: "name", header: "Name", cell: (s) => <div><p className="font-medium">{s.user.name}{s.id === me?.adminId && <span className="ml-2 rounded-full bg-brand-soft px-2 py-0.5 text-xs text-brand">You</span>}</p><p className="text-xs text-muted">{s.user.email}</p></div> },
            { key: "status", header: "Status", cell: (s) => <span className={s.active ? "font-medium text-success" : "text-muted"}>{s.active ? "Active" : "Deactivated"}</span> },
            { key: "mfa", header: "Two-step sign-in", cell: (s) => <span className={s.mfaEnabled ? "font-medium text-success" : "text-muted"}>{s.mfaEnabled ? "On" : "Off"}</span> },
            { key: "added", header: "Added", cell: (s) => <span className="text-muted">{relTime(s.createdAt)}</span> },
            { key: "act", header: "", align: "right", cell: (s) => {
              const self = s.id === me?.adminId;
              return (
                <div className="flex justify-end gap-2">
                  <Button size="sm" variant="ghost" disabled={self} title={self ? "Use your own sign-in to change your password" : "Set a new password"} onClick={() => setResetting(s)}>Reset password</Button>
                  <Button size="sm" variant="outline" disabled={self || setActive.isPending} title={self ? "You cannot deactivate yourself" : undefined} onClick={() => (s.active ? setConfirm(s) : setActive.mutate({ id: s.id, active: true }, { onSuccess: () => toast("Staff reactivated"), onError: (e) => toast(e instanceof ApiError ? e.message : "Failed", { tone: "error" }) }))}>{s.active ? "Deactivate" : "Activate"}</Button>
                </div>
              );
            } },
          ]} />
      </Panel>

      {adding && <AddModal onClose={() => setAdding(false)} />}
      {resetting && <ResetModal staff={resetting} onClose={() => setResetting(null)} />}

      <Modal open={!!confirm} onClose={() => setConfirm(null)} title="Deactivate staff?" width="max-w-md">
        <p className="text-sm text-muted"><b className="text-ink">{confirm?.user.name}</b> will be signed out and can no longer open this console. You can reactivate them later.</p>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="ghost" size="sm" onClick={() => setConfirm(null)}>Cancel</Button>
          <Button variant="danger" size="sm" disabled={setActive.isPending} onClick={() => confirm && setActive.mutate({ id: confirm.id, active: false }, { onSuccess: () => { toast("Staff deactivated"); setConfirm(null); }, onError: (e) => { toast(e instanceof ApiError ? e.message : "Failed", { tone: "error" }); setConfirm(null); } })}>Deactivate</Button>
        </div>
      </Modal>
    </>
  );
}

function strength(p: string) {
  if (!p) return "At least 8 characters. A mix of letters, numbers and symbols is best.";
  if (p.length < 8) return `${8 - p.length} more character${8 - p.length === 1 ? "" : "s"} needed`;
  const score = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((r) => r.test(p)).length;
  return score >= 3 ? "Strong password" : "OK, but adding numbers and symbols makes it stronger";
}

function AddModal({ onClose }: { onClose: () => void }) {
  const add = useAddStaff();
  const [f, setF] = useState({ name: "", email: "", password: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  return (
    <Modal open onClose={onClose} title="Add staff" width="max-w-md">
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); setErrors({}); add.mutate(f, { onSuccess: () => { toast("Staff added"); onClose(); }, onError: (err) => { if (err instanceof ApiError) { setErrors(err.fields ?? { email: err.message }); } else toast("Could not add", { tone: "error" }); } }); }}>
        <DField label="Name" error={errors.name}><DInput value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} autoFocus required /></DField>
        <DField label="Email" error={errors.email}><DInput type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} required /></DField>
        <DField label="Password" hint={strength(f.password)} error={errors.password}><DInput type="password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} autoComplete="new-password" minLength={8} required /></DField>
        <div className="flex justify-end gap-2 pt-2"><Button type="button" variant="ghost" size="sm" onClick={onClose}>Cancel</Button><Button size="sm" disabled={add.isPending || !f.name.trim() || f.password.length < 8}>{add.isPending ? "Adding…" : "Add staff"}</Button></div>
      </form>
    </Modal>
  );
}

function ResetModal({ staff, onClose }: { staff: StaffRow; onClose: () => void }) {
  const reset = useResetStaffPassword();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  return (
    <Modal open onClose={onClose} title="Reset password" width="max-w-md">
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); setError(""); reset.mutate({ id: staff.id, password }, { onSuccess: () => { toast(`New password set for ${staff.user.name}`); onClose(); }, onError: (err) => setError(err instanceof ApiError ? (err.fields?.password ?? err.message) : "Could not reset") }); }}>
        <p className="text-sm text-muted">Set a new password for <b className="text-ink">{staff.user.name}</b>. They are signed out everywhere and use the new one next time. Tell them in person or over a safe channel.</p>
        <DField label="New password" hint={strength(password)} error={error}><DInput type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" minLength={8} autoFocus required /></DField>
        <div className="flex justify-end gap-2 pt-2"><Button type="button" variant="ghost" size="sm" onClick={onClose}>Cancel</Button><Button size="sm" disabled={reset.isPending || password.length < 8}>{reset.isPending ? "Saving…" : "Set password"}</Button></div>
      </form>
    </Modal>
  );
}
