"use client";
import { Can } from "@/ui/can";
import Link from "next/link";
import { BarChart3, CalendarCheck, CalendarDays, MapPin, Search } from "lucide-react";
import { useDue, useOverview } from "@/features/payroll/hooks";
import { isoDate } from "@/shared/dates";
import { AppBar } from "@/ui/mobile/app-bar";
import { Amount } from "@/ui/mobile/money";
import { Avatar, EmptyState, ListSkeleton, Row, Section } from "@/ui/mobile/list";

/** Payroll home: two big actions, today's marking status, who is waiting to be paid, and the other payroll screens. */
export default function PayrollHome() {
  const { data, isLoading } = useDue();
  const { data: overview } = useOverview(isoDate());
  const due = data?.workers.filter((w) => BigInt(w.toPayNow) > 0n) ?? [];
  const pendingSites = overview ? overview.sites.filter((s) => s.assigned > 0 && !s.done) : [];
  return (
    <>
      <AppBar large title="Payroll" />
      <main className="space-y-6">
        <div className="grid grid-cols-2 gap-3 px-4">
          <Can p="payroll:attendance"><Link href="/payroll/mark" className="flex flex-col gap-3 rounded-card bg-brand p-4 text-brand-ink transition active:scale-[0.98]">
            <CalendarCheck size={30} /><span className="text-lg font-semibold leading-tight">Mark attendance</span>
          </Link></Can>
          <Link href="/payroll/workers" className="flex flex-col gap-3 rounded-card bg-brand-soft p-4 text-brand transition active:scale-[0.98]">
            <Search size={30} /><span className="text-lg font-semibold leading-tight">Search worker</span>
          </Link>
        </div>

        <Can p="payroll:attendance">{overview && overview.sitesTotal > 0 && (
          <Link href="/payroll/mark" className="mx-4 flex items-center gap-3 rounded-xl bg-amber-50 px-4 py-3 text-sm font-medium text-warning">
            <CalendarDays size={18} className="shrink-0" />
            <span className="flex-1">
              {overview.sitesDone} of {overview.sitesTotal} site{overview.sitesTotal === 1 ? "" : "s"} marked today
              {pendingSites.length > 0 && <span className="block text-xs font-normal opacity-80">Waiting: {pendingSites.map((s) => s.siteName).join(", ")}</span>}
            </span>
          </Link>
        )}</Can>

        <div className="mx-4 grid grid-cols-2 divide-x divide-border rounded-card border border-border">
          <div className="p-4"><p className="text-xs font-medium text-muted">To pay now</p><Amount paise={data?.totalToPay ?? "0"} className="text-xl font-bold" /><p className="text-xs text-muted">{due.length} worker{due.length === 1 ? "" : "s"} waiting</p></div>
          <div className="p-4"><p className="text-xs font-medium text-muted">Advances out</p><Amount paise={data?.advancesOut ?? "0"} className="text-xl font-bold" /></div>
        </div>

        {isLoading ? <ListSkeleton rows={4} /> : due.length === 0 ? (
          <EmptyState title="Nobody is waiting for pay" hint="Marked days become payable when their pay period ends." />
        ) : (
          <Section title="Payments due">
            {due.map((w) => (
              <Row key={w.id} href={`/payroll/workers/${w.id}`} leading={<Avatar name={w.name} />} title={w.name}
                subtitle={BigInt(w.upcoming) > 0n ? <>Plus <Amount paise={w.upcoming} /> upcoming</> : "Ready to pay"}
                trailing={<Amount paise={w.toPayNow} className="text-base font-semibold" />} />
            ))}
          </Section>
        )}

        <Section title="More">
          <Row href="/payroll/summary" leading={<BarChart3 className="text-brand" />} title="Payroll summary" subtitle="This week, this month, cost per site" />
          <Row href="/payroll/sheet" leading={<CalendarDays className="text-brand" />} title="Attendance sheet" subtitle="Whole month for a site" />
          <Row href="/payroll/sites" leading={<MapPin className="text-brand" />} title="Workers by site" subtitle="Rates, pay cycle, add or remove" />
        </Section>
      </main>
    </>
  );
}
