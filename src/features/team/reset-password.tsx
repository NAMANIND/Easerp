"use client";
import { useState } from "react";
import { ApiError } from "@/shared/api-client";
import { DField, DInput } from "@/ui/desktop/controls";
import { Modal } from "@/ui/desktop/page";
import { Sheet } from "@/ui/primitives/sheet";
import { toast } from "@/ui/mobile/toast";
import { Button } from "@/ui/primitives/button";
import { Field, Input } from "@/ui/primitives/input";

interface Props { name: string; onClose: () => void; run: (password: string) => Promise<unknown> }

/** Shared logic: set a new password for someone who forgot theirs. They sign in with it, then change it themselves. */
function useReset({ name, onClose, run }: Props) {
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit() {
    setBusy(true); setError("");
    try { await run(pw); toast(`New password set for ${name}`); onClose(); }
    catch (e) { setError(e instanceof ApiError ? (e.fields ? Object.values(e.fields)[0]! : e.message) : "Could not reset the password"); setBusy(false); }
  }
  return { pw, setPw, busy, error, submit, ok: pw.length >= 8 };
}
const NOTE = "They are signed out everywhere. Tell them this password in person or on a call, and ask them to change it after signing in (Settings → Account).";

export function ResetPasswordSheet(props: Props) {
  const f = useReset(props);
  return (
    <Sheet open onClose={props.onClose} title={`Reset password for ${props.name}`}>
      <div className="space-y-4">
        <p className="text-sm text-muted">{NOTE}</p>
        <Field label="New password (at least 8 characters)"><Input type="password" value={f.pw} onChange={(e) => f.setPw(e.target.value)} autoComplete="new-password" autoFocus /></Field>
        {f.error && <p role="alert" className="text-sm text-danger">{f.error}</p>}
        <Button full size="lg" variant="danger" disabled={!f.ok || f.busy} onClick={() => void f.submit()}>{f.busy ? "Saving…" : "Set new password"}</Button>
      </div>
    </Sheet>
  );
}

export function ResetPasswordDialog(props: Props) {
  const f = useReset(props);
  return (
    <Modal open onClose={props.onClose} title={`Reset password for ${props.name}`} width="max-w-md">
      <div className="space-y-4">
        <p className="text-sm text-muted">{NOTE}</p>
        <DField label="New password (at least 8 characters)"><DInput type="password" value={f.pw} onChange={(e) => f.setPw(e.target.value)} autoComplete="new-password" autoFocus /></DField>
        {f.error && <p role="alert" className="text-sm text-danger">{f.error}</p>}
        <div className="flex justify-end gap-2"><Button size="sm" variant="ghost" onClick={props.onClose}>Cancel</Button><Button size="sm" variant="danger" disabled={!f.ok || f.busy} onClick={() => void f.submit()}>{f.busy ? "Saving…" : "Set new password"}</Button></div>
      </div>
    </Modal>
  );
}
