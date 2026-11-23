"use client";
import { useEffect, useId, useRef, useState } from "react";
import { ChevronDown, Plus, X } from "lucide-react";
import { cn } from "../cn";

export interface ComboOption { id: string; label: string; hint?: React.ReactNode; /** Extra text the search also matches (a phone number). */ keywords?: string }

/**
 * One field for choosing, searching and creating. Nothing is listed until it is opened. Typing narrows the list. When
 * what you typed matches nothing exactly, "Create" adds it on the spot and picks it (only if `onCreate` is given).
 *
 * Pass `onQuery` when the options come from the server for the typed text (then they are not filtered here).
 */
export function Combobox({ value, label, options, placeholder, loading, clearable, dense, autoFocus, onChange, onQuery, onCreate, createLabel = (q) => `Create “${q}”`, empty = "Nothing found." }: {
  value: string; label: string; options: ComboOption[] | undefined; placeholder: string; loading?: boolean; clearable?: boolean;
  /** Desktop sizing: shorter field, and the list floats over the page instead of pushing it down. */
  dense?: boolean; autoFocus?: boolean;
  onChange: (id: string, label: string) => void;
  onQuery?: (q: string) => void;
  onCreate?: (name: string) => Promise<ComboOption>;
  createLabel?: (q: string) => string;
  empty?: string;
}) {
  const listId = useId();
  const box = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const close = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);
  const typed = q.trim();
  const shown = (options ?? []).filter((o) => onQuery || !typed || `${o.label} ${o.keywords ?? ""}`.toLowerCase().includes(typed.toLowerCase()));
  const exact = (options ?? []).some((o) => o.label.trim().toLowerCase() === typed.toLowerCase());
  const canCreate = !!onCreate && !!typed && !exact && !loading;

  const search = (v: string) => { setQ(v); onQuery?.(v); };
  const pick = (id: string, l: string) => { onChange(id, l); setOpen(false); search(""); };
  async function create() {
    if (!onCreate) return;
    setBusy(true);
    try { const o = await onCreate(typed); pick(o.id, o.label); } catch { /* the caller shows the error */ } finally { setBusy(false); }
  }

  return (
    <div ref={box} className={cn(dense ? "relative" : "space-y-2")}>
      <div className="relative">
        <input
          value={open ? q : label}
          placeholder={placeholder}
          onFocus={() => { setOpen(true); search(""); }}
          onChange={(e) => { setOpen(true); search(e.target.value); }}
          autoFocus={autoFocus}
          className={cn("w-full border border-border bg-bg outline-none focus:border-brand", dense ? "h-10 rounded-lg pl-3 pr-9 text-sm focus:ring-2 focus:ring-brand/20" : "h-12 rounded-xl pl-4 pr-11 text-base")}
          aria-label={placeholder} aria-expanded={open} aria-controls={listId} role="combobox"
        />
        {value && clearable && !open
          ? <button aria-label="Clear" onClick={() => onChange("", "")} className="absolute right-2 top-1/2 grid size-8 -translate-y-1/2 place-items-center text-muted"><X size={18} /></button>
          : <ChevronDown size={18} className={cn("pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-muted transition", open && "rotate-180")} />}
      </div>
      {open && (
        <div id={listId} role="listbox" className={cn("max-h-60 divide-y divide-border overflow-y-auto border border-border bg-bg", dense ? "absolute z-20 mt-1 w-full rounded-lg text-sm shadow-lg" : "rounded-xl shadow-md")}>
          {canCreate && (
            <button disabled={busy} onClick={create} className="flex w-full items-center gap-3 px-4 py-3 text-left font-semibold text-brand">
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-brand-soft"><Plus size={18} /></span>
              <span className="min-w-0 flex-1 truncate">{busy ? "Adding…" : createLabel(typed)}</span>
            </button>
          )}
          {shown.map((o) => (
            <button key={o.id} role="option" aria-selected={value === o.id} onClick={() => pick(o.id, o.label)} className={cn("flex w-full items-center justify-between gap-3 px-4 py-3 text-left", value === o.id && "bg-brand-soft")}>
              <span className="min-w-0 truncate font-medium">{o.label}</span>
              {o.hint != null && <span className="shrink-0 text-sm text-muted">{o.hint}</span>}
            </button>
          ))}
          {!loading && shown.length === 0 && !canCreate && <p className="px-4 py-3 text-sm text-muted">{empty}</p>}
          {loading && shown.length === 0 && <p className="px-4 py-3 text-sm text-muted">Loading…</p>}
        </div>
      )}
    </div>
  );
}
