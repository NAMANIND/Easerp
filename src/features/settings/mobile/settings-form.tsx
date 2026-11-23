"use client";
import { useState } from "react";
import { api, ApiError } from "@/shared/api-client";
import { useMe } from "@/shared/use-me";
import { Skeleton } from "@/ui/mobile/list";
import { toast } from "@/ui/mobile/toast";
import { Button } from "@/ui/primitives/button";
import { useSaveSettings, useSettings, type Settings } from "../hooks";

/**
 * Wraps a settings screen: loads settings, renders the form once they are here, and gives it a save() that shows
 * the server's message on failure. Non-owners see the form disabled.
 */
export function SettingsScreen({ children }: { children: (s: Settings, save: (patch: Partial<Record<keyof Settings, unknown>>) => Promise<boolean>, disabled: boolean, busy: boolean) => React.ReactNode }) {
  const { data, isLoading } = useSettings();
  const { can } = useMe();
  const m = useSaveSettings();
  const save = async (patch: Partial<Record<keyof Settings, unknown>>) => {
    try { await m.mutateAsync(patch); toast("Saved"); return true; }
    catch (e) { toast(e instanceof ApiError ? (e.fields ? Object.values(e.fields)[0]! : e.message) : "Could not save", { tone: "error" }); return false; }
  };
  if (isLoading || !data) return <div className="space-y-3 px-4"><Skeleton className="h-14 w-full" /><Skeleton className="h-14 w-full" /><Skeleton className="h-14 w-full" /></div>;
  const disabled = !can("settings:edit");
  return (
    <>
      {disabled && <p className="mx-4 mb-4 rounded-xl bg-surface px-4 py-3 text-sm text-muted">Only the business owner can change these.</p>}
      {children(data, save, disabled, m.isPending)}
    </>
  );
}

export const SaveBar = ({ onClick, disabled, busy }: { onClick: () => void; disabled?: boolean; busy?: boolean }) => (
  <div className="fixed inset-x-0 bottom-0 z-40 mx-auto max-w-md border-t border-border bg-bg/95 px-4 pb-[calc(env(safe-area-inset-bottom)+0.875rem)] pt-3 backdrop-blur">
    <Button full size="lg" disabled={disabled || busy} onClick={onClick}>{busy ? "Saving…" : "Save"}</Button>
  </div>
);

export { api };
