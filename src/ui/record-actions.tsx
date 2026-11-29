"use client";
import { useState } from "react";
import { toast } from "@/ui/mobile/toast";
import { ApiError } from "@/shared/api-client";
import { Button } from "@/ui/primitives/button";

/**
 * "Archive or delete" block for a person or party record (customer, worker). Archiving hides the record from new work
 * and keeps its history. Delete erases it for good and the server only allows it when it has no history at all.
 */
export function RecordActions({ noun, archiveLabel, archiveHint, onArchive, onDelete, busy }: {
  noun: string; archiveLabel?: string; archiveHint?: string;
  onArchive?: () => Promise<unknown>; onDelete: () => Promise<unknown>; busy?: boolean;
}) {
  const [confirming, setConfirming] = useState(false);
  const [working, setWorking] = useState(false);
  const run = async (fn: () => Promise<unknown>, done: string) => {
    setWorking(true);
    try { await fn(); toast(done); } catch (e) { toast(e instanceof ApiError ? e.message : "Could not do that", { tone: "error" }); setConfirming(false); } finally { setWorking(false); }
  };
  const off = busy || working;
  return (
    <div className="space-y-3 border-t border-border pt-4">
      {onArchive && archiveLabel && (
        <div>
          <Button full variant="outline" disabled={off} onClick={() => run(onArchive, archiveLabel === "Restore" ? "Restored" : "Archived")}>{archiveLabel} {noun}</Button>
          {archiveHint && <p className="mt-1.5 text-xs text-muted">{archiveHint}</p>}
        </div>
      )}
      {!confirming ? (
        <Button full variant="dangerOutline" disabled={off} onClick={() => setConfirming(true)}>Delete {noun}</Button>
      ) : (
        <div className="space-y-2 rounded-xl border border-danger/40 p-3">
          <p className="text-sm">Delete this {noun} for good? This cannot be undone. It only works if nothing was ever recorded for them.</p>
          <div className="flex gap-2">
            <Button full variant="outline" size="sm" disabled={off} onClick={() => setConfirming(false)}>Cancel</Button>
            <Button full variant="danger" size="sm" disabled={off} onClick={() => run(onDelete, "Deleted")}>Yes, delete</Button>
          </div>
        </div>
      )}
    </div>
  );
}
