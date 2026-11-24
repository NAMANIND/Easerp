"use client";
import { useRouter } from "next/navigation";
import { Search, X } from "lucide-react";
import { useState } from "react";
import { useGlobalSearch } from "@/features/search/hooks";
import { AppBar } from "@/ui/mobile/app-bar";
import { ListSkeleton, Row, Section } from "@/ui/mobile/list";

/** Mobile search: customers, bills, workers, funds and more, in one box. */
export default function SearchPage() {
  const router = useRouter();
  const [q, setQ] = useState("");
  const { groups, loading, ready } = useGlobalSearch(q);
  return (
    <>
      <AppBar back title="Search" />
      <main className="space-y-4 px-4 pb-8">
        <div className="relative">
          <Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
          <input value={q} onChange={(e) => setQ(e.target.value)} autoFocus placeholder="Name, phone, bill no., amount…" aria-label="Search"
            className="h-12 w-full rounded-xl border border-border bg-bg pl-11 pr-11 text-base outline-none focus:border-brand focus:ring-2 focus:ring-brand/20" />
          {q && <button aria-label="Clear" onClick={() => setQ("")} className="absolute right-2 top-1/2 grid size-8 -translate-y-1/2 place-items-center text-muted"><X size={18} /></button>}
        </div>
        {!ready && <p className="px-2 pt-6 text-center text-sm text-muted">Type at least 2 letters to search customers, bills, workers, funds, contracts and transactions.</p>}
        {loading && <div className="-mx-4"><ListSkeleton rows={4} /></div>}
        {ready && !loading && groups?.length === 0 && <p className="px-2 pt-6 text-center text-sm text-muted">Nothing found for “{q.trim()}”.</p>}
        {groups?.map((g) => (
          <Section key={g.kind} title={g.label} className="-mx-4">
            {g.hits.map((h) => <Row key={`${h.kind}${h.id}`} onClick={() => router.push(h.href)} title={h.title} subtitle={h.subtitle} />)}
          </Section>
        ))}
      </main>
    </>
  );
}
