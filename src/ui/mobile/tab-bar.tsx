"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { FileText, Home, Plus, Users } from "lucide-react";
import { FinancesIcon } from "@/ui/finances-icon";
import { closeEntry, openEntry, useEntryStore } from "@/features/money/entry-store";
import { useMe } from "@/shared/use-me";
import { canMakeEntry, canOpen } from "@/shared/access";
import { cn } from "../cn";
import { Sheet } from "../primitives/sheet";
import { ENTRY_NAME } from "./entry-name";
import { EntryForm } from "./entry-form";

const TABS = [
  { href: "/", label: "Home", icon: Home, module: null },
  { href: "/money", label: "Finances", icon: FinancesIcon, module: "MONEY" },
  { href: "/payroll", label: "Payroll", icon: Users, module: "PAYROLL" },
  { href: "/billing", label: "Billing", icon: FileText, module: "BILLING" },
] as const;

/** Screens that are step-by-step flows, and settings forms with a Save bar, own the bottom of the screen, so the tab bar hides on them. */
const isFlow = (path: string) => /\/(new|mark|pay|edit|attendance|move)(\/|$)/.test(path) || /^\/settings\/(business|billing|payroll)$/.test(path);

/** Native-style bottom tab bar with a raised centre "New entry" button. */
export function TabBar() {
  const path = usePathname();
  const { data: me, can } = useMe();
  const entry = useEntryStore();
  if (isFlow(path)) return null;

  const tabs = TABS.filter((t) => !me || ((!t.module || me.modules.includes(t.module)) && canOpen(t.href, can)));
  const mid = Math.ceil(tabs.length / 2);
  const left = tabs.slice(0, mid);
  const right = tabs.slice(mid);

  const item = (t: (typeof TABS)[number]) => {
    const active = t.href === "/" ? path === "/" : path.startsWith(t.href);
    return (
      <Link key={t.href} href={t.href} aria-current={active ? "page" : undefined} className="flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] font-medium">
        <t.icon size={24} strokeWidth={active ? 2.4 : 1.8} className={cn("transition", active ? "text-brand" : "text-muted")} />
        <span className={active ? "text-brand" : "text-muted"}>{t.label}</span>
      </Link>
    );
  };

  return (
    <>
      <nav className="app-chrome pb-safe fixed inset-x-0 bottom-0 z-40 mx-auto max-w-md border-t border-border bg-bg/95 backdrop-blur" aria-label="Main">
        <div className="flex items-end px-2">
          {left.map(item)}
          <div className="flex flex-1 justify-center">
            {(!me || canMakeEntry(can)) && <button
              onClick={() => openEntry()}
              aria-label={ENTRY_NAME}
              className="-mt-6 grid size-16 place-items-center rounded-full bg-brand text-brand-ink shadow-lg shadow-brand/30 ring-4 ring-bg transition active:scale-95"
            >
              <Plus size={30} strokeWidth={2.4} />
            </button>}
          </div>
          {right.map(item)}
        </div>
      </nav>
      <Sheet open={entry.open} onClose={closeEntry} title={ENTRY_NAME}>
        {entry.open && <EntryForm key={entry.request?.fundTxnId ?? "new"} initialFundTxnId={entry.request?.fundTxnId} onDone={closeEntry} />}
      </Sheet>
    </>
  );
}
