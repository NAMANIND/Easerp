"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Check, ChevronsUpDown, Plus, Settings2 } from "lucide-react";
import { AddFirmDialog } from "@/features/firms/desktop/dialogs";
import { errMsg, useFirms, useSwitchFirm } from "@/features/firms/hooks";
import { useMe } from "@/shared/use-me";
import { cn } from "../cn";
import { toast } from "../mobile/toast";

/** The firm name at the top of the sidebar. A dropdown to switch firms when you have several or can add one. */
export function FirmMenu() {
  const { data: me } = useMe();
  const { data: firms } = useFirms();
  const switchTo = useSwitchFirm();
  const [open, setOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", down);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("mousedown", down); document.removeEventListener("keydown", key); };
  }, [open]);

  if (!me) return <div className="h-[76px]" />;
  const multiple = me.orgs.length > 1;
  const canAdd = !!firms?.canManage && !!firms.cap.canAdd;
  const interactive = multiple || canAdd;
  const head = (
    <>
      <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-brand text-lg font-bold text-brand-ink">{me.org.name.slice(0, 1).toUpperCase()}</span>
      <span className="min-w-0 flex-1 text-left leading-tight"><span className="block truncate font-semibold">{me.org.name}</span><span className="block text-xs text-muted">{me.firm.isPrimary && multiple ? "Primary firm" : "Easerp"}</span></span>
      {interactive && <ChevronsUpDown size={16} className="shrink-0 text-muted" />}
    </>
  );
  return (
    <div ref={box} className="relative px-3 py-4">
      {interactive ? (
        <button onClick={() => setOpen((v) => !v)} aria-haspopup="menu" aria-expanded={open} className="flex w-full items-center gap-3 rounded-lg px-2 py-1.5 transition hover:bg-surface">{head}</button>
      ) : <div className="flex items-center gap-3 px-2 py-1.5">{head}</div>}
      {open && (
        <div role="menu" className="absolute inset-x-3 top-[calc(100%-6px)] z-40 overflow-hidden rounded-xl border border-border bg-bg py-1 shadow-xl">
          <p className="px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wide text-muted">Your firms</p>
          {me.orgs.map((f) => {
            const current = f.id === me.org.id;
            return (
              <button key={f.id} role="menuitem" onClick={() => (current ? setOpen(false) : switchTo(f.id).catch((e) => toast(errMsg(e), { tone: "error" })))} className={cn("flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-surface", current && "font-semibold")}>
                <span className="min-w-0 flex-1 truncate">{f.name}</span>
                {f.isPrimary && <span className="rounded-full bg-brand-soft px-2 py-0.5 text-[11px] font-semibold text-brand">Primary</span>}
                {current && <Check size={15} className="text-brand" />}
              </button>
            );
          })}
          {firms?.canManage && (
            <div className="mt-1 border-t border-border pt-1">
              <button role="menuitem" disabled={!canAdd} onClick={() => { setOpen(false); setAdding(true); }} className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-surface disabled:opacity-50"><Plus size={15} />Add a firm{!canAdd && <span className="ml-auto text-xs text-muted">limit reached</span>}</button>
              <Link role="menuitem" href="/settings/firms" onClick={() => setOpen(false)} className="flex items-center gap-2 px-3 py-2 text-sm hover:bg-surface"><Settings2 size={15} />Manage firms and teams</Link>
            </div>
          )}
        </div>
      )}
      <AddFirmDialog open={adding} onClose={() => setAdding(false)} />
    </div>
  );
}
