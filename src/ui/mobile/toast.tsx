"use client";
import { useSyncExternalStore } from "react";

interface ToastItem { id: number; message: string; action?: { label: string; run: () => void }; tone: "ok" | "error" }
let items: ToastItem[] = [];
let nextId = 1;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

/** Show a toast. `action` adds a button (e.g. Undo). Auto-dismisses; replaces any previous toast. */
export function toast(message: string, opts: { action?: ToastItem["action"]; tone?: ToastItem["tone"]; ms?: number } = {}) {
  const id = nextId++;
  items = [{ id, message, action: opts.action, tone: opts.tone ?? "ok" }];
  emit();
  setTimeout(() => {
    items = items.filter((t) => t.id !== id);
    emit();
  }, opts.ms ?? (opts.action ? 7000 : 3000));
}

export function Toaster() {
  const list = useSyncExternalStore((cb) => (listeners.add(cb), () => listeners.delete(cb)), () => items, () => items);
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-28 z-[60] mx-auto flex max-w-md flex-col items-center gap-2 px-4" aria-live="polite">
      {list.map((t) => (
        <div key={t.id} className={`pointer-events-auto flex w-full items-center justify-between gap-3 rounded-2xl px-4 py-3 text-sm font-medium text-white shadow-lg ${t.tone === "error" ? "bg-danger" : "bg-ink"}`}>
          <span>{t.message}</span>
          {t.action && <button className="font-semibold text-brand-soft underline" onClick={() => { t.action!.run(); items = []; emit(); }}>{t.action.label}</button>}
        </div>
      ))}
    </div>
  );
}
