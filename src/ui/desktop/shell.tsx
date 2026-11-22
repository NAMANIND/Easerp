"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { LogOut, Menu, Plus, Search, Smartphone, X, ChevronRight } from "lucide-react";
import { closeEntry, openEntry, useEntryStore } from "@/features/money/entry-store";
import { api } from "@/shared/api-client";
import { useMe } from "@/shared/use-me";
import { canMakeEntry, canOpen } from "@/shared/access";
import { AccessGuard } from "@/ui/access-guard";
import { cn } from "../cn";
import { EntryForm } from "../mobile/entry-form";
import { ENTRY_NAME } from "../mobile/entry-name";
import { ShareHost } from "@/features/share/share-host";
import { Toaster } from "../mobile/toast";
import { Button } from "../primitives/button";
import { NAV, type NavItem } from "./nav";
import { CommandPalette } from "./command-palette";
import { FirmMenu } from "./firm-menu";

const isActive = (path: string, href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(href + "/"));

/** Client desktop app: sidebar with the active module's sub-pages, top bar with search and New entry. */
export function DesktopShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const { data: me, isLoading, hasModule, can } = useMe();
  const entry = useEntryStore();
  const [palette, setPalette] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const canMakeEntryRef = useRef(false);
  const allowEntry = canMakeEntry(can);
  useEffect(() => { canMakeEntryRef.current = allowEntry; }, [allowEntry]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setPalette((v) => !v); }
      if (e.key === "Escape") setDrawer(false);
      if (e.key === "n" && canMakeEntryRef.current && !e.metaKey && !e.ctrlKey && !["INPUT", "TEXTAREA", "SELECT"].includes((e.target as HTMLElement).tagName)) openEntry();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  if (isLoading || !me) return <div className="grid min-h-dvh place-items-center text-sm text-muted">Loading…</div>;
  const items = NAV.filter((n) => !n.module || hasModule(n.module))
    .filter((n) => canOpen(n.href, can) || n.href === "/settings")
    .map((n) => ({ ...n, children: n.children?.filter((c) => canOpen(c.href, can)) }));

  return (
    <div className="flex min-h-dvh bg-surface/40">
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-border bg-bg print:hidden lg:flex">
        <SidebarContent me={me} items={items} path={path} />
      </aside>

      {/* Below 1024px the sidebar becomes a slide-in drawer opened from the top bar. */}
      <div className={cn("fixed inset-0 z-50 lg:hidden print:hidden", drawer ? "" : "pointer-events-none")} inert={!drawer}>
        <div className={cn("absolute inset-0 bg-black/40 transition-opacity", drawer ? "opacity-100" : "opacity-0")} onClick={() => setDrawer(false)} />
        <aside role="dialog" aria-modal="true" aria-label="Navigation" className={cn("absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col bg-bg shadow-2xl transition-transform duration-200", drawer ? "translate-x-0" : "-translate-x-full")}>
          <button onClick={() => setDrawer(false)} aria-label="Close menu" className="absolute right-3 top-4 grid size-8 place-items-center rounded-md text-muted hover:bg-surface"><X size={18} /></button>
          <SidebarContent me={me} items={items} path={path} onNavigate={() => setDrawer(false)} />
        </aside>
      </div>

      <div className="flex min-w-0 flex-1 flex-col">
        {me.impersonating && (
          <div className="flex items-center justify-center gap-4 bg-brand px-4 py-2 text-sm font-medium text-brand-ink">
            Viewing as support{me.readOnly ? " (read-only)" : ""}
            <button className="underline" onClick={async () => { await api.post("/api/admin/impersonation/end"); window.location.assign("/admin/orgs"); }}>Exit</button>
          </div>
        )}
        <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-border bg-bg/90 px-4 backdrop-blur print:hidden lg:px-6">
          <button onClick={() => setDrawer(true)} aria-label="Open menu" className="grid size-9 shrink-0 place-items-center rounded-lg text-ink hover:bg-surface lg:hidden"><Menu size={20} /></button>
          <button onClick={() => setPalette(true)} className="flex h-9 w-full max-w-sm items-center gap-2 rounded-lg border border-border bg-surface/60 px-3 text-sm text-muted hover:bg-surface">
            <Search size={15} />Search or jump to…<kbd className="ml-auto rounded border border-border bg-bg px-1.5 text-[11px]">⌘K</kbd>
          </button>
          <div className="flex-1" />
          {!me.readOnly && canMakeEntry(can) && <Button size="sm" onClick={() => openEntry()}><Plus size={16} />{ENTRY_NAME}</Button>}
        </header>
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 print:p-0 sm:px-6 lg:px-10"><AccessGuard>{children}</AccessGuard></main>
      </div>

      <EntryDialog open={entry.open} fundTxnId={entry.request?.fundTxnId} />
      {palette && <CommandPalette onClose={() => setPalette(false)} />}
      <Toaster />
      <ShareHost />
    </div>
  );
}

type Me = NonNullable<ReturnType<typeof useMe>["data"]>;

/** Org header, the module list (active module expands its pages) and the user footer. Shared by the sidebar and the drawer. */
function SidebarContent({ me, items, path, onNavigate }: { me: Me; items: NavItem[]; path: string; onNavigate?: () => void }) {
  const router = useRouter();
  return (
    <>
      <div className={onNavigate ? "pr-9" : ""}><FirmMenu /></div>
      <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 pb-4" aria-label="Main">
        {items.map((n) => {
          const active = isActive(path, n.href) && (n.href !== "/" || path === "/");
          return (
            <div key={n.href}>
              <Link href={n.href} onClick={onNavigate} aria-current={active ? "page" : undefined}
                className={cn("flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition", active ? "bg-brand-soft text-brand" : "text-muted hover:bg-surface hover:text-ink")}>
                <n.icon size={18} />{n.label}
                {n.children && <ChevronRight size={15} aria-hidden className={cn("ml-auto transition-transform duration-300 ease-out motion-reduce:transition-none", active ? "rotate-90" : "opacity-50")} />}
              </Link>
              {n.children && (
                /* The group is always in the page and opens by animating its height (grid rows 0fr to 1fr), so it slides open
                   and closed instead of popping. `inert` keeps the hidden links out of keyboard and screen-reader reach. */
                <div className={cn("grid transition-[grid-template-rows] duration-300 ease-out motion-reduce:transition-none", active ? "grid-rows-[1fr]" : "grid-rows-[0fr]")} inert={!active} aria-hidden={!active}>
                  <div className="overflow-hidden">
                    <div className="ml-5 mt-1 space-y-0.5 border-l border-border pl-3">
                      {n.children.map((c, i) => {
                        const on = c.href === n.href ? path === c.href : isActive(path, c.href);
                        return (
                          <Link key={c.href} href={c.href} onClick={onNavigate} style={{ transitionDelay: active ? `${80 + i * 30}ms` : "0ms" }}
                            className={cn("block rounded-md px-3 py-1.5 text-[13px] transition-[opacity,transform,color] duration-300 ease-out motion-reduce:transition-none", active ? "translate-x-0 opacity-100" : "-translate-x-2 opacity-0", on ? "font-semibold text-ink" : "text-muted hover:text-ink")}>
                            {c.label}
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </nav>
      <div className="space-y-1 border-t border-border p-3">
        <button onClick={() => { document.cookie = "ease_view=mobile; path=/; max-age=31536000; samesite=lax"; window.location.reload(); }} className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-muted hover:bg-surface hover:text-ink"><Smartphone size={16} />Mobile view</button>
        <div className="flex items-center gap-3 rounded-lg px-3 py-2">
          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-brand-soft text-sm font-semibold text-brand">{me.user.name.slice(0, 1)}</span>
          <div className="min-w-0 flex-1 leading-tight"><p className="truncate text-sm font-medium">{me.user.name}</p><p className="truncate text-xs text-muted">{me.user.email ?? me.user.phone}</p></div>
          <button aria-label="Sign out" title="Sign out" onClick={async () => { await api.post("/api/v1/auth/logout"); router.replace("/login"); router.refresh(); }} className="grid size-8 place-items-center rounded-md text-muted hover:bg-surface hover:text-ink"><LogOut size={16} /></button>
        </div>
      </div>
    </>
  );
}

function EntryDialog({ open, fundTxnId }: { open: boolean; fundTxnId?: string }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && closeEntry();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-4">
      <div className="absolute inset-0 bg-black/40" onClick={closeEntry} />
      <div role="dialog" aria-modal="true" aria-label={ENTRY_NAME} className="relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-bg p-5 shadow-2xl">
        <h2 className="mb-4 text-xl font-semibold">{ENTRY_NAME}</h2>
        <EntryForm key={fundTxnId ?? "new"} initialFundTxnId={fundTxnId} onDone={closeEntry} />
      </div>
    </div>
  );
}
