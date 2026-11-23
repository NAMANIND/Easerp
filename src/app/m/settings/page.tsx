"use client";
import { useRouter } from "next/navigation";
import { Boxes, Building2, Building, FileText, Landmark, KeyRound, LogOut, MapPin, Monitor, ShieldCheck, Tags, UserPlus, Users, Link2 } from "lucide-react";
import { useFirms } from "@/features/firms/hooks";
import { useSettings } from "@/features/settings/hooks";
import { api } from "@/shared/api-client";
import { useMe } from "@/shared/use-me";
import { AppBar } from "@/ui/mobile/app-bar";
import { Badge, Row, Section } from "@/ui/mobile/list";
import { switchView } from "@/ui/mobile/view-switch";

/** Settings home. Company details are set once here and printed on every bill. */
export default function SettingsHome() {
  const router = useRouter();
  const { data: s } = useSettings();
  const { data: me, hasModule, can } = useMe();
  const { data: firms } = useFirms();
  const showFirms = !!firms && (firms.canManage || firms.firms.length > 1);
  return (
    <>
      <AppBar back title="Settings" />
      <main className="space-y-6 pb-8">
        <Section title="Your business">
          <Row href="/settings/business" leading={<Building2 className="text-brand" />} title="Business details" subtitle={s?.legalName ?? me?.org.name}
            trailing={s?.gstin ? <Badge tone="success">GSTIN set</Badge> : <Badge tone="warning">Add GSTIN</Badge>} />
          {hasModule("BILLING") && <Row href="/settings/billing" leading={<FileText className="text-brand" />} title="Bills & template" subtitle="Look, numbering, terms, credit days" />}
          {hasModule("BILLING") && <Row href="/settings/items" leading={<Boxes className="text-brand" />} title="Items & GST rates" subtitle="Your item list with HSN and rates" />}
        </Section>
        <Section title="Operations">
          <Row href="/settings/sites" leading={<MapPin className="text-brand" />} title="Sites" />
          {hasModule("PAYROLL") && <Row href="/settings/payroll" leading={<Users className="text-brand" />} title="Payroll rules" subtitle="Pay-week day, overtime" />}
        </Section>
        {hasModule("MONEY") && (
          <Section title="Finances setup">
            <Row href="/settings/accounts" leading={<Landmark className="text-brand" />} title="Accounts" subtitle="Cash, bank and opening balances" />
            <Row href="/settings/categories" leading={<Tags className="text-brand" />} title="Categories" subtitle="What money is spent on" />
            <Row href="/settings/link-types" leading={<Link2 className="text-brand" />} title="Link types" subtitle="How transactions are related" />
          </Section>
        )}
        {showFirms && (
          <Section title="Firms">
            <Row href="/settings/firms" leading={<Building className="text-brand" />} title="Your firms" subtitle={`${firms!.cap.used} of ${firms!.cap.max} firms${firms!.canManage ? " · add firms and manage their teams" : ""}`} />
          </Section>
        )}
        {can("users:manage") && (
          <Section title="People">
            <Row href="/settings/team" leading={<UserPlus className="text-brand" />} title="Team" subtitle="Invite people and set their role" />
            <Row href="/settings/roles" leading={<ShieldCheck className="text-brand" />} title="Roles" subtitle="What each role can do" />
          </Section>
        )}
        <Section title="You">
          <Row href="/settings/account" leading={<KeyRound className="text-brand" />} title="Account & password" subtitle="Change password, sign out other devices" />
          <Row onClick={() => switchView("desktop")} chevron={false} leading={<Monitor className="text-brand" />} title="Use desktop view" subtitle="Switch this device to the desktop layout" />
          <Row onClick={async () => { await api.post("/api/v1/auth/logout"); router.replace("/login"); router.refresh(); }} chevron={false}
            leading={<LogOut className="text-danger" />} title={<span className="text-danger">Sign out</span>} subtitle={me?.user.email ?? undefined} />
        </Section>
      </main>
    </>
  );
}
