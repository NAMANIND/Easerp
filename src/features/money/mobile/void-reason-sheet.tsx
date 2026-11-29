"use client";
import { useState } from "react";
import { Button } from "@/ui/primitives/button";
import { Field, Input } from "@/ui/primitives/input";
import { Sheet } from "@/ui/primitives/sheet";

/** Ask for a reason, then run `onConfirm(reason)`. Used wherever something is voided. */
export function VoidReasonSheet({ open, title, hint, busy, onClose, onConfirm }: { open: boolean; title: string; hint?: string; busy?: boolean; onClose: () => void; onConfirm: (reason: string) => void }) {
  const [reason, setReason] = useState("");
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      <div className="space-y-5">
        <p className="text-sm text-muted">{hint ?? "It stays visible, struck through, and no longer counts."}</p>
        <Field label="Reason"><Input value={reason} onChange={(e) => setReason(e.target.value)} autoFocus /></Field>
        <Button full variant="danger" size="lg" disabled={reason.trim().length < 3 || busy} onClick={() => { onConfirm(reason.trim()); setReason(""); }}>Delete</Button>
      </div>
    </Sheet>
  );
}
