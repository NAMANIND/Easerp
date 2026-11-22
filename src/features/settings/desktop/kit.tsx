"use client";
import { api, ApiError } from "@/shared/api-client";
import { useMe } from "@/shared/use-me";
import { toast } from "@/ui/mobile/toast";
import { Skeleton } from "@/ui/mobile/list";
import { useSaveSettings, useSettings, type Settings } from "../hooks";

export { api };

/** The first message from an API error (field message first), for toasts. */
export const errText = (e: unknown, fallback = "Could not save") => (e instanceof ApiError ? (e.fields ? Object.values(e.fields)[0]! : e.message) : fallback);

/** Banner shown to people who may read but not change a settings area. */
export function OwnerNotice({ what }: { what: string }) {
  return <p className="mb-6 rounded-lg border border-border bg-surface px-4 py-3 text-sm text-muted">Only the business owner can change {what}. You can look, but not edit.</p>;
}

type Patch = Partial<Record<keyof Settings, unknown>>;

/**
 * Loads the org settings and hands them to a form once they are here, with a save() that toasts the
 * server's message. `disabled` is true for anyone without settings:edit.
 */
export function SettingsLoader({ children }: { children: (s: Settings, save: (p: Patch) => Promise<boolean>, disabled: boolean, busy: boolean) => React.ReactNode }) {
  const { data, isLoading } = useSettings();
  const { can } = useMe();
  const m = useSaveSettings();
  const save = async (patch: Patch) => {
    try { await m.mutateAsync(patch); toast("Saved"); return true; }
    catch (e) { toast(errText(e), { tone: "error" }); return false; }
  };
  if (isLoading || !data) return <div className="space-y-4"><Skeleton className="h-40 w-full" /><Skeleton className="h-40 w-full" /></div>;
  return <>{children(data, save, !can("settings:edit"), m.isPending)}</>;
}

/** Right-aligned save row at the bottom of a form panel. */
export function FormFooter({ children }: { children: React.ReactNode }) {
  return <div className="flex items-center justify-end gap-3 rounded-xl border border-border bg-bg px-5 py-3.5">{children}</div>;
}

export const textarea = "w-full rounded-lg border border-border bg-bg px-3 py-2 text-sm outline-none placeholder:text-muted/60 focus:border-brand focus:ring-2 focus:ring-brand/20 disabled:bg-surface disabled:text-muted";
