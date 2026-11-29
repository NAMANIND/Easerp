"use client";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { CornerDownLeft, Plus } from "lucide-react";
import { useGlobalSearch } from "@/features/search/hooks";
import { matchQuickLinks } from "@/features/search/quick-links";
import { openEntry } from "@/features/money/entry-store";
import { useMe } from "@/shared/use-me";
import { cn } from "../cn";
import { ENTRY_NAME } from "../mobile/entry-name";
import { NAV } from "./nav";

/** ⌘K: jump to any page or start a New entry. */
export function CommandPalette({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const { hasModule, can } = useMe();
  const [q, setQ] = useState("");
  const [i, setI] = useState(0);
  const input = useRef<HTMLInputElement>(null);

  const all = useMemo(() => {
    const rows: { label: string; hint: string; run: () => void }[] = [{ label: ENTRY_NAME, hint: "Money in or out", run: () => openEntry() }];
    for (const n of NAV.filter((x) => !x.module || hasModule(x.module))) {
      for (const c of n.children ?? [{ href: n.href, label: n.label }]) rows.push({ label: n.children ? `${n.label} · ${c.label}` : c.label, hint: c.href, run: () => router.push(c.href) });
    }
    return rows;
  }, [hasModule, router]);
  const byName = all.filter((r) => r.label.toLowerCase().includes(q.toLowerCase())).slice(0, 6);
  // Settings are also found by what is inside them ("signature", "logo", "upi qr"), not just by page name.
  const byKeyword = q.trim() ? matchQuickLinks(q, can, hasModule, 8).filter((l) => l.href.startsWith("/settings/") && !byName.some((r) => r.hint === l.href && r.label.toLowerCase().includes(l.label.toLowerCase())))
    .map((l) => ({ label: l.label, hint: l.hint, run: () => router.push(l.href) })) : [];
  const pages = [...byName, ...byKeyword].slice(0, 8);
  const found = useGlobalSearch(q);
  // Desktop has no payable page of its own; it opens the list.
  const data = (found.groups ?? []).flatMap((g) => g.hits.map((h) => ({ label: h.title, hint: h.subtitle, group: g.label, run: () => router.push(h.kind === "payable" ? "/money/payables" : h.href) })));
  const list = [...pages.map((p) => ({ ...p, group: "" })), ...data];

  useEffect(() => { input.current?.focus(); }, []);
  const go = (n: number) => { list[n]?.run(); onClose(); };

  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center p-4 pt-[15vh]">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div role="dialog" aria-label="Command palette" className="relative w-full max-w-lg overflow-hidden rounded-2xl bg-bg shadow-2xl">
        <input ref={input} value={q} onChange={(e) => { setQ(e.target.value); setI(0); }} placeholder="Search pages, customers, bills, workers, funds…"
          onKeyDown={(e) => {
            if (e.key === "Escape") onClose();
            if (e.key === "ArrowDown") { e.preventDefault(); setI((v) => Math.min(v + 1, list.length - 1)); }
            if (e.key === "ArrowUp") { e.preventDefault(); setI((v) => Math.max(v - 1, 0)); }
            if (e.key === "Enter") go(i);
          }}
          className="h-12 w-full border-b border-border bg-transparent px-4 text-sm outline-none" />
        <ul className="max-h-80 overflow-y-auto p-2">
          {list.map((r, n) => (
            <li key={`${r.group}${r.label}${n}`}>
              {r.group && list[n - 1]?.group !== r.group && <p className="px-3 pb-1 pt-3 text-xs font-semibold uppercase tracking-wide text-muted">{r.group}</p>}
              <button onClick={() => go(n)} onMouseEnter={() => setI(n)} className={cn("flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm", n === i && "bg-brand-soft")}>
                <span className="flex min-w-0 items-center gap-2 truncate font-medium">{r.label === ENTRY_NAME && <Plus size={15} />}{r.label}</span>
                <span className="flex min-w-0 shrink items-center gap-2 truncate pl-3 text-xs text-muted">{r.hint}{n === i && <CornerDownLeft size={13} />}</span>
              </button>
            </li>
          ))}
          {found.searching && <li className="px-3 py-3 text-center text-sm text-muted">Searching…</li>}
          {list.length === 0 && !found.searching && <li className="px-3 py-6 text-center text-sm text-muted">Nothing matches.</li>}
        </ul>
      </div>
    </div>
  );
}
