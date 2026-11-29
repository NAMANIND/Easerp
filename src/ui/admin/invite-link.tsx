"use client";
import { Copy } from "lucide-react";
import { Button } from "../primitives/button";
import { toast } from "../mobile/toast";

/** The one-time invite link. Shown once; the server keeps only a hash. */
export function InviteLink({ url, expiresInDays, who, existing }: { url: string; expiresInDays: number; who?: string; existing?: boolean }) {
  const full = typeof window === "undefined" ? url : `${window.location.origin}${url}`;
  return (
    <div className="space-y-3 rounded-xl border border-brand/30 bg-brand-soft/50 p-4">
      <p className="text-sm font-semibold">Invite link{who ? ` for ${who}` : ""}</p>
      <p className="break-all rounded-lg bg-bg px-3 py-2 font-mono text-xs">{full}</p>
      <div className="flex items-center gap-3">
        <Button size="sm" onClick={async () => { await navigator.clipboard.writeText(full); toast("Link copied"); }}><Copy size={14} />Copy link</Button>
        <p className="text-xs text-muted">Works once, expires in {expiresInDays} days.</p>
      </div>
      {existing && <p className="rounded-lg bg-bg px-3 py-2 text-xs text-brand">This person already has an Easerp login, so no password is set here. They sign in with their existing password to join.</p>}
      <p className="text-xs font-medium text-warning">Copy it now. It is shown only this once and cannot be recovered.</p>
    </div>
  );
}
