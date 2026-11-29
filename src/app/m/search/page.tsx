"use client";
import { useRouter } from "next/navigation";
import { Loader2, Search, X } from "lucide-react";
import { useMemo, useState } from "react";
import { openEntry } from "@/features/money/entry-store";
import { useGlobalSearch } from "@/features/search/hooks";
import { matchQuickLinks, type QuickLink } from "@/features/search/quick-links";
import { useMe } from "@/shared/use-me";
import { AppBar } from "@/ui/mobile/app-bar";
import { ListSkeleton, Row, Section } from "@/ui/mobile/list";

/**
 * Mobile search. Screens and actions ("new bill", "team", "gst") are matched instantly in the browser from a list that
 * ships with the app. Customers, bills, workers, funds and the rest are looked up on the server after typing pauses,
 * with a visible "Searching…" the whole time so the screen is never blank or silent.
 */
export default function SearchPage() {
  const router = useRouter();
  const { can, hasModule } = useMe();
  const [q, setQ] = useState("");
  const { groups, loading, searching, ready } = useGlobalSearch(q);
  const typed = q.trim();
  const links = useMemo(() => matchQuickLinks(typed, can, hasModule, typed ? 6 : 8), [typed, can, hasModule]);
  const go = (l: QuickLink) => (l.action === "entry" ? openEntry() : router.push(l.href));
  const noData = ready && !searching && groups?.length === 0;
  return (
    <>
      <AppBar back title="Search" />
      <main className="space-y-4 px-4 pb-8">
        <div className="relative">
          <Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
          <input value={q} onChange={(e) => setQ(e.target.value)} autoFocus placeholder="Screens, names, phone, bill no., amount…" aria-label="Search"
            className="h-12 w-full rounded-xl border border-border bg-bg pl-11 pr-11 text-base outline-none focus:border-brand focus:ring-2 focus:ring-brand/20" />
          {searching ? <Loader2 aria-label="Searching" size={18} className="absolute right-4 top-1/2 -translate-y-1/2 animate-spin text-muted" />
            : q && <button aria-label="Clear" onClick={() => setQ("")} className="absolute right-2 top-1/2 grid size-8 -translate-y-1/2 place-items-center text-muted"><X size={18} /></button>}
        </div>
        {links.length > 0 && (
          <Section title={typed ? "Go to" : "Quick links"} className="-mx-4">
            {links.map((l) => <Row key={l.label} onClick={() => go(l)} title={l.label} subtitle={l.hint} />)}
          </Section>
        )}
        {typed.length === 1 && <p className="px-2 text-center text-sm text-muted">Keep typing to search customers, bills, workers and more.</p>}
        {loading && <div className="-mx-4"><ListSkeleton rows={3} /></div>}
        {noData && <p className="px-2 pt-2 text-center text-sm text-muted">No customers, bills or other records match “{typed}”.</p>}
        {groups?.map((g) => (
          <Section key={g.kind} title={g.label} className="-mx-4">
            {g.hits.map((h) => <Row key={`${h.kind}${h.id}`} onClick={() => router.push(h.href)} title={h.title} subtitle={h.subtitle} />)}
          </Section>
        ))}
      </main>
    </>
  );
}
