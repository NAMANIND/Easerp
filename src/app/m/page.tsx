"use client";
import Link from "next/link";
import { ChevronRight, FileText, Search, Settings, Users } from "lucide-react";
import { FinancesIcon } from "@/ui/finances-icon";
import { api } from "@/shared/api-client";
import { useMe } from "@/shared/use-me";
import { canOpen } from "@/shared/access";
import { AppBar } from "@/ui/mobile/app-bar";
import { FirmChip } from "@/ui/mobile/firm-chip";
import { Skeleton } from "@/ui/mobile/list";
import { HomeDashboard } from "@/features/dashboard/mobile-dashboard";

const MODULES = [
  { key: "MONEY", href: "/money", label: "Finances", hint: "Money in, money out", icon: FinancesIcon },
  { key: "PAYROLL", href: "/payroll", label: "Payroll", hint: "Attendance, workers, pay", icon: Users },
  { key: "BILLING", href: "/billing", label: "Billing", hint: "Challans, bills, payments", icon: FileText },
] as const;

/** Mobile Home: module tiles first (entering data is the main job). Roles that may see reports also get a short dashboard. */
export default function MobileHome() {
  const { data: me, isLoading, can } = useMe();
  const tiles = MODULES.filter((m) => me?.modules.includes(m.key) && canOpen(m.href, can));
  const showDashboard = can("reports:org"); // only roles that may see reports get numbers on Home
  return (
    <>
      <AppBar large title={isLoading ? "Hello" : `Hello, ${me?.user.name.split(" ")[0]}`} action={<div className="flex"><Link href="/search" aria-label="Search" className="grid size-11 place-items-center rounded-full text-ink active:bg-surface"><Search size={24} /></Link><Link href="/settings" aria-label="Settings" className="grid size-11 place-items-center rounded-full text-ink active:bg-surface"><Settings size={24} /></Link></div>} />
      <main className="space-y-3 px-4 pt-1">
        <div className="px-1 pb-1"><FirmChip /></div>
        {me?.impersonating && (
          <div className="flex items-center justify-between rounded-xl bg-brand-soft px-4 py-3 text-sm font-medium text-brand">
            <span>Viewing as support{me.readOnly ? " (read-only)" : ""}</span>
            <button className="font-semibold underline" onClick={async () => { await api.post("/api/admin/impersonation/end"); window.location.assign("/admin/orgs"); }}>Exit</button>
          </div>
        )}
        {isLoading && [0, 1, 2].map((i) => <Skeleton key={i} className="h-20 w-full rounded-card" />)}
        {showDashboard ? (
          <>
            <div className="grid grid-cols-3 gap-2.5">
              {tiles.map(({ href, label, icon: Icon }) => (
                <Link key={href} href={href} className="flex flex-col items-center gap-2 rounded-card border border-border bg-bg px-2 py-3.5 text-center transition active:scale-[0.97] active:bg-surface">
                  <span className="grid size-11 place-items-center rounded-2xl bg-brand-soft text-brand"><Icon size={24} /></span>
                  <span className="text-sm font-semibold">{label}</span>
                </Link>
              ))}
            </div>
            <HomeDashboard />
          </>
        ) : tiles.map(({ href, label, hint, icon: Icon }) => (
          <Link key={href} href={href} className="flex items-center gap-4 rounded-card border border-border bg-bg p-4 transition active:scale-[0.99] active:bg-surface">
            <span className="grid size-14 place-items-center rounded-2xl bg-brand-soft text-brand"><Icon size={28} /></span>
            <span className="flex-1">
              <span className="block text-lg font-semibold">{label}</span>
              <span className="block text-sm text-muted">{hint}</span>
            </span>
            <ChevronRight className="text-muted/60" />
          </Link>
        ))}
      </main>
    </>
  );
}
