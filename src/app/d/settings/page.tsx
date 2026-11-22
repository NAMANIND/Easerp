"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Boxes, Building, Building2, FileText, Landmark, Link2, KeyRound, LogOut, MapPin, ShieldCheck, Tags, UserPlus, Users } from "lucide-react";
import { useFirms } from "@/features/firms/hooks";
import { useAllAccounts, useAllCategories } from "@/features/money/hooks";
import { useSettings } from "@/features/settings/hooks";
import { useMembers, useRoles } from "@/features/team/hooks";
import { api } from "@/shared/api-client";
import { useMe } from "@/shared/use-me";
import { PageHeader } from "@/ui/desktop/page";

type Card = { href: string; title: string; text: string; icon: React.ElementType; status?: React.ReactNode; show?: boolean };

/** Settings home: every setting in one grid, with a hint of its current state. */
export default function SettingsOverview() {
  const router = useRouter();
  const { data: me, hasModule, can } = useMe();
  const { data: s } = useSettings();
  const sites = useQuery({ queryKey: ["sites", "all"], queryFn: async () => (await api.list<{ id: string }>("/api/v1/sites?limit=100")).items });
  const accounts = useAllAccounts();
  const categories = useAllCategories();
  const members = useMembers();
  const roles = useRoles();
  const owner = can("users:manage");
  const firms = useFirms();
  const showFirms = !!firms.data && (firms.data.canManage || firms.data.firms.length > 1);

  const cards: Card[] = [
    { href: "/settings/business", title: "Business details", text: "Name, GSTIN, address and bank details printed on bills.", icon: Building2, status: s?.gstin ? <span className="text-success">GSTIN set</span> : <span className="text-warning">GSTIN not set</span> },
    { href: "/settings/billing", title: "Bills & template", text: "Look, numbering, credit days, terms and footer.", icon: FileText, show: hasModule("BILLING"), status: s ? `${s.defaultTemplate} · next INV…` : undefined },
    { href: "/settings/items", title: "Items & GST rates", text: "Your item list with HSN codes and GST rates.", icon: Boxes, show: hasModule("BILLING") },
    { href: "/settings/sites", title: "Sites", text: "Each place your workers go to.", icon: MapPin, status: sites.data ? `${sites.data.length} site${sites.data.length === 1 ? "" : "s"}` : undefined },
    { href: "/settings/payroll", title: "Payroll rules", text: "Pay-week day, working hours and overtime.", icon: Users, show: hasModule("PAYROLL"), status: s ? `Week ends ${["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][s.weekEndDay]}` : undefined },
    { href: "/settings/accounts", title: "Accounts", text: "Cash, bank and opening balances.", icon: Landmark, show: hasModule("MONEY"), status: accounts.data ? `${accounts.data.length} accounts` : undefined },
    { href: "/settings/categories", title: "Categories", text: "What money is spent on.", icon: Tags, show: hasModule("MONEY"), status: categories.data ? `${categories.data.length} categories` : undefined },
    { href: "/settings/link-types", title: "Link types", text: "How transactions are related to each other.", icon: Link2, show: hasModule("MONEY") },
    { href: "/settings/firms", title: "Firms", text: "Switch between your firms, add one, and manage each firm's team.", icon: Building, show: showFirms, status: firms.data ? `${firms.data.cap.used} of ${firms.data.cap.max} firms` : undefined },
    { href: "/settings/team", title: "Team", text: "Invite people and turn their access on or off.", icon: UserPlus, show: owner, status: members.data ? `${members.data.members.length} people` : undefined },
    { href: "/settings/account", title: "Account & password", text: "Change your password and sign out other devices.", icon: KeyRound },
    { href: "/settings/roles", title: "Roles", text: "What each role is allowed to do.", icon: ShieldCheck, show: owner, status: roles.data ? `${roles.data.length} roles` : undefined },
  ];

  return (
    <>
      <PageHeader title="Settings" description={`Set up ${me?.org.name ?? "your business"} once. Everything else uses it.`} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {cards.filter((c) => c.show !== false).map((c) => (
          <Link key={c.href} href={c.href} className="group flex flex-col gap-3 rounded-xl border border-border bg-bg p-5 transition hover:border-brand/40 hover:shadow-sm">
            <span className="flex items-center justify-between"><span className="grid size-10 place-items-center rounded-lg bg-brand-soft text-brand"><c.icon size={20} /></span><span className="text-xs font-medium text-muted">{c.status}</span></span>
            <span><span className="block font-semibold group-hover:text-brand">{c.title}</span><span className="mt-0.5 block text-sm text-muted">{c.text}</span></span>
          </Link>
        ))}
        <button onClick={async () => { await api.post("/api/v1/auth/logout"); router.replace("/login"); router.refresh(); }} className="flex flex-col gap-3 rounded-xl border border-border bg-bg p-5 text-left transition hover:border-danger/40">
          <span className="grid size-10 place-items-center rounded-lg bg-red-50 text-danger"><LogOut size={20} /></span>
          <span><span className="block font-semibold text-danger">Sign out</span><span className="mt-0.5 block text-sm text-muted">{me?.user.email ?? me?.user.phone}</span></span>
        </button>
      </div>
    </>
  );
}
