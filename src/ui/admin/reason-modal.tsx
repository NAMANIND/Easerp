"use client";
import { useState } from "react";
import { Button } from "../primitives/button";
import { DField, DInput, Toggle } from "@/ui/desktop/controls";
import { Modal } from "@/ui/desktop/page";

/** Ask for a reason (and optionally a read-only toggle) before a sensitive admin action. */
export function ReasonModal({ open, onClose, title, description, confirmLabel, danger, minLength = 3, readOnlyOption, busy, onConfirm }: {
  open: boolean; onClose: () => void; title: string; description?: string; confirmLabel: string; danger?: boolean; minLength?: number;
  readOnlyOption?: boolean; busy?: boolean; onConfirm: (reason: string, readOnly: boolean) => void;
}) {
  const [reason, setReason] = useState("");
  const [readOnly, setReadOnly] = useState(true);
  return (
    <Modal open={open} onClose={onClose} title={title} width="max-w-md">
      <div className="space-y-4">
        {description && <p className="text-sm text-muted">{description}</p>}
        <DField label="Reason" hint={`At least ${minLength} characters. It is written to the audit log.`}><DInput value={reason} onChange={(e) => setReason(e.target.value)} autoFocus /></DField>
        {readOnlyOption && (
          <div className="flex items-center justify-between rounded-lg border border-border px-3 py-2.5">
            <div><p className="text-sm font-medium">Read-only</p><p className="text-xs text-muted">Nothing can be changed while you are viewing.</p></div>
            <Toggle checked={readOnly} onChange={setReadOnly} label="Read-only" />
          </div>
        )}
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" size="sm" onClick={onClose}>Cancel</Button>
          <Button size="sm" variant={danger ? "danger" : "primary"} disabled={reason.trim().length < minLength || busy} onClick={() => onConfirm(reason.trim(), readOnly)}>{confirmLabel}</Button>
        </div>
      </div>
    </Modal>
  );
}
