"use client";
import { LogoMark } from "../logo";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { Building2, KeyRound, LayoutDashboard, LogOut, ScrollText, ShieldCheck, Layers, Users } from "lucide-react";
import { useAdminMe } from "@/features/admin/hooks";
import { api } from "@/shared/api-client";
import { cn } from "../cn";
import { Toaster } from "../mobile/toast";

const NAV = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard },
  { href: "/admin/orgs", label: "Organizations", icon: Building2 },
  { href: "/admin/clients", label: "Clients", icon: Users },
  { href: "/admin/plans", label: "Plans", icon: Layers },
  { href: "/admin/staff", label: "Platform staff", icon: ShieldCheck },
  { href: "/admin/audit", label: "Audit log", icon: ScrollText },
  { href: "/admin/security", label: "Security", icon: KeyRound },
];

/** Super admin console: sidebar + content. Signs out to /admin/login when there is no admin session. */
export function AdminShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const { data: me, isError, isLoading } = useAdminMe();

  useEffect(() => { if (isError) router.replace("/admin/login"); }, [isError, router]);
  if (isLoading || !me) return <div className="grid min-h-dvh place-items-center text-sm text-muted">Loading…</div>;

  return (
    <div className="flex min-h-dvh bg-surface/40">
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-border bg-bg lg:flex">
        <div className="flex items-center gap-3 px-6 py-5">
          <LogoMark size={36} />
          <div className="leading-tight"><p className="font-semibold">Easerp</p><p className="text-xs text-muted">Super admin</p></div>
        </div>
        <nav className="flex-1 space-y-1 px-3" aria-label="Admin">
          {NAV.map(({ href, label, icon: Icon }) => {
            const active = href === "/admin" ? path === "/admin" : path.startsWith(href);
            return (
              <Link key={href} href={href} aria-current={active ? "page" : undefined}
                className={cn("flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition", active ? "bg-brand-soft text-brand" : "text-muted hover:bg-surface hover:text-ink")}>
                <Icon size={18} />{label}
              </Link>
            );
          })}
        </nav>
        <div className="border-t border-border p-3">
          <div className="flex items-center gap-3 rounded-lg px-3 py-2">
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand-soft text-sm font-semibold text-brand">{me.name.slice(0, 1)}</span>
            <div className="min-w-0 flex-1 leading-tight"><p className="truncate text-sm font-medium">{me.name}</p><p className="truncate text-xs text-muted">{me.email}</p></div>
            <button aria-label="Sign out" title="Sign out" onClick={async () => { await api.post("/api/admin/auth/logout"); router.replace("/admin/login"); }} className="grid size-8 place-items-center rounded-md text-muted hover:bg-surface hover:text-ink"><LogOut size={16} /></button>
          </div>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <nav className="flex gap-1 overflow-x-auto border-b border-border bg-bg px-3 py-2 lg:hidden" aria-label="Admin">
          {NAV.map(({ href, label }) => <Link key={href} href={href} className={cn("shrink-0 rounded-lg px-3 py-2 text-sm font-medium", (href === "/admin" ? path === "/admin" : path.startsWith(href)) ? "bg-brand-soft text-brand" : "text-muted")}>{label}</Link>)}
        </nav>
        <main className="mx-auto max-w-6xl px-6 py-8 lg:px-10">{children}</main>
      </div>
      <Toaster />
    </div>
  );
}
