"use client";
import { useState } from "react";
import { Check, Copy, Download, ShieldCheck, ShieldOff } from "lucide-react";
import { useAdminMe } from "@/features/admin/hooks";
import { useChangeOwnPassword, useMfaDisable, useMfaEnable, useMfaSetup, type MfaSetup } from "@/features/admin/security-hooks";
import { ApiError } from "@/shared/api-client";
import { DField, DInput } from "@/ui/desktop/controls";
import { Modal, PageHeader, Panel } from "@/ui/desktop/page";
import { toast } from "@/ui/mobile/toast";
import { Button } from "@/ui/primitives/button";

const copy = async (text: string, what: string) => {
  try { await navigator.clipboard.writeText(text); toast(`${what} copied`); } catch { toast("Could not copy", { tone: "error" }); }
};

/** Your own sign-in security: two-step sign-in with an authenticator app, plus one-time backup codes. */
export default function SecurityPage() {
  const { data: me, isLoading } = useAdminMe();
  const setup = useMfaSetup();
  const enable = useMfaEnable();
  const [pending, setPending] = useState<MfaSetup | null>(null);
  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState("");
  const [backup, setBackup] = useState<string[] | null>(null);
  const [saved, setSaved] = useState(false);
  const [turningOff, setTurningOff] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);

  const start = () => setup.mutate(undefined, { onSuccess: (s) => { setPending(s); setCode(""); setCodeError(""); }, onError: (e) => toast(e instanceof ApiError ? e.message : "Could not start setup", { tone: "error" }) });
  const confirm = () => { setCodeError(""); enable.mutate(code, { onSuccess: (r) => { setBackup(r.backupCodes); setSaved(false); setPending(null); toast("Two-step sign-in is on"); }, onError: (e) => setCodeError(e instanceof ApiError ? (e.fields?.code ?? e.message) : "Could not confirm") }); };

  // The backup codes are shown only once, right after turning it on.
  if (backup) {
    const text = `Easerp backup codes for ${me?.email ?? "your account"}\nEach code works once.\n\n${backup.join("\n")}\n`;
    return (
      <>
        <PageHeader title="Save your backup codes" description="If you lose your phone, a backup code lets you sign in. Each works once. They will not be shown again." />
        <Panel className="max-w-xl">
          <div className="space-y-5 p-6">
            <div className="grid grid-cols-2 gap-2 font-mono text-base" aria-label="Backup codes">{backup.map((c) => <code key={c} className="rounded-lg border border-border bg-surface/60 px-3 py-2 text-center tracking-wider">{c}</code>)}</div>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" onClick={() => copy(backup.join("\n"), "Backup codes")}><Copy size={15} />Copy all</Button>
              <Button variant="outline" size="sm" onClick={() => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type: "text/plain" })); a.download = "easerp-backup-codes.txt"; a.click(); URL.revokeObjectURL(a.href); }}><Download size={15} />Download</Button>
            </div>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={saved} onChange={(e) => setSaved(e.target.checked)} className="size-4 accent-[var(--color-brand)]" />I have saved these codes somewhere safe</label>
            <Button size="sm" disabled={!saved} onClick={() => setBackup(null)}>Done</Button>
          </div>
        </Panel>
      </>
    );
  }

  return (
    <>
      <PageHeader title="Security" description="Protect your sign-in. Anyone with this console can see every client, so two-step sign-in is strongly recommended." />

      <Panel title="Two-step sign-in" className="max-w-2xl"
        action={me && <span className={me.mfaEnabled ? "inline-flex items-center gap-1 rounded-full bg-green-50 px-2.5 py-0.5 text-xs font-semibold text-success" : "inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-warning"}>{me.mfaEnabled ? <><ShieldCheck size={13} />On</> : <><ShieldOff size={13} />Off</>}</span>}>
        <div className="space-y-5 p-6 text-sm">
          {isLoading && <p className="text-muted">Loading…</p>}

          {me && !me.mfaEnabled && !pending && (
            <>
              <p className="text-muted">After your password, you will also enter a 6-digit code from an authenticator app (Google Authenticator, 1Password, Authy and others). Even if someone learns your password, they cannot sign in.</p>
              <Button size="sm" disabled={setup.isPending} onClick={start}>{setup.isPending ? "Starting…" : "Set up two-step sign-in"}</Button>
            </>
          )}

          {me && !me.mfaEnabled && pending && (
            <div className="grid gap-6 sm:grid-cols-[auto_1fr]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={pending.qrDataUrl} alt="QR code to scan with your authenticator app" width={190} height={190} className="rounded-lg border border-border" />
              <div className="space-y-4">
                <ol className="list-decimal space-y-1 pl-5 text-muted"><li>Open your authenticator app and scan the code.</li><li>Type the 6-digit code it shows to confirm.</li></ol>
                <div>
                  <p className="mb-1 text-xs font-medium text-muted">Can&apos;t scan? Enter this key instead</p>
                  <div className="flex items-center gap-2"><code className="break-all rounded-md bg-surface px-2 py-1 font-mono text-xs">{pending.secret.match(/.{1,4}/g)?.join(" ")}</code><button onClick={() => copy(pending.secret, "Key")} aria-label="Copy key" className="grid size-7 place-items-center rounded-md text-muted hover:bg-surface"><Copy size={14} /></button></div>
                </div>
                <form onSubmit={(e) => { e.preventDefault(); confirm(); }} className="space-y-3">
                  <DField label="6-digit code" error={codeError}><DInput value={code} onChange={(e) => setCode(e.target.value.replace(/[^\d ]/g, ""))} inputMode="numeric" autoComplete="one-time-code" maxLength={7} placeholder="123 456" autoFocus className="max-w-40 font-mono tracking-widest" /></DField>
                  <div className="flex gap-2"><Button size="sm" disabled={code.replace(/\s/g, "").length !== 6 || enable.isPending}><Check size={15} />{enable.isPending ? "Checking…" : "Confirm and turn on"}</Button><Button type="button" variant="ghost" size="sm" onClick={() => setPending(null)}>Cancel</Button></div>
                </form>
              </div>
            </div>
          )}

          {me?.mfaEnabled && (
            <>
              <p className="text-muted">Two-step sign-in is on for <b className="text-ink">{me.email}</b>. You have <b className="text-ink">{me.backupCodesLeft}</b> backup code{me.backupCodesLeft === 1 ? "" : "s"} left.</p>
              {me.backupCodesLeft <= 2 && <p className="rounded-lg bg-amber-50 px-3 py-2 text-warning">You are running low on backup codes. Turn two-step off and on again to get a fresh set.</p>}
              <Button variant="outline" size="sm" onClick={() => setTurningOff(true)}>Turn off two-step sign-in</Button>
            </>
          )}
        </div>
      </Panel>

      <Panel title="Password" className="mt-6 max-w-2xl">
        <div className="space-y-4 p-6 text-sm">
          <p className="text-muted">Change the password you sign in with. Your other signed-in devices are signed out.</p>
          <Button variant="outline" size="sm" onClick={() => setChangingPassword(true)}>Change password</Button>
        </div>
      </Panel>

      {changingPassword && <PasswordModal onClose={() => setChangingPassword(false)} />}
      {turningOff && <DisableModal onClose={() => setTurningOff(false)} />}
    </>
  );
}

function DisableModal({ onClose }: { onClose: () => void }) {
  const disable = useMfaDisable();
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  return (
    <Modal open onClose={onClose} title="Turn off two-step sign-in" width="max-w-md">
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); setErrors({}); disable.mutate({ password, code }, { onSuccess: () => { toast("Two-step sign-in is off"); onClose(); }, onError: (err) => setErrors(err instanceof ApiError ? (err.fields ?? { code: err.message }) : { code: "Could not turn off" }) }); }}>
        <p className="text-sm text-muted">Confirm it is you. Your sign-in will be protected by your password alone.</p>
        <DField label="Password" error={errors.password}><DInput type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" autoFocus required /></DField>
        <DField label="Code from your app, or a backup code" error={errors.code}><DInput value={code} onChange={(e) => setCode(e.target.value)} autoComplete="one-time-code" required className="font-mono" /></DField>
        <div className="flex justify-end gap-2 pt-2"><Button type="button" variant="ghost" size="sm" onClick={onClose}>Cancel</Button><Button variant="danger" size="sm" disabled={disable.isPending || !password || code.trim().length < 6}>Turn off</Button></div>
      </form>
    </Modal>
  );
}

function PasswordModal({ onClose }: { onClose: () => void }) {
  const change = useChangeOwnPassword();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const mismatch = again.length > 0 && next !== again;
  return (
    <Modal open onClose={onClose} title="Change password" width="max-w-md">
      <form className="space-y-4" onSubmit={(e) => {
        e.preventDefault(); setErrors({});
        change.mutate({ currentPassword: current, newPassword: next }, {
          onSuccess: (r) => { toast(r.signedOutElsewhere ? `Password changed. ${r.signedOutElsewhere} other sign-in${r.signedOutElsewhere === 1 ? "" : "s"} signed out` : "Password changed"); onClose(); },
          onError: (err) => setErrors(err instanceof ApiError ? (err.fields ?? { currentPassword: err.message }) : { currentPassword: "Could not change the password" }),
        });
      }}>
        <DField label="Current password" error={errors.currentPassword}><DInput type="password" value={current} onChange={(e) => setCurrent(e.target.value)} autoComplete="current-password" autoFocus required /></DField>
        <DField label="New password" hint="At least 8 characters. Use something long and unique." error={errors.newPassword}><DInput type="password" value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" required /></DField>
        <DField label="New password again" error={mismatch ? "Does not match" : undefined}><DInput type="password" value={again} onChange={(e) => setAgain(e.target.value)} autoComplete="new-password" required /></DField>
        <div className="flex justify-end gap-2 pt-2"><Button type="button" variant="ghost" size="sm" onClick={onClose}>Cancel</Button><Button size="sm" disabled={change.isPending || !current || next.length < 8 || next !== again}>{change.isPending ? "Saving…" : "Change password"}</Button></div>
      </form>
    </Modal>
  );
}
