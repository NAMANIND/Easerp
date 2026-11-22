"use client";
import Link from "next/link";
import { CalendarCheck, Search } from "lucide-react";
import { useDue } from "@/features/payroll/hooks";
import { AppBar } from "@/ui/mobile/app-bar";
import { Amount } from "@/ui/mobile/money";
import { Avatar, EmptyState, ListSkeleton, Row, Section } from "@/ui/mobile/list";

/** Payroll home: two big actions, then who is waiting to be paid. */
export default function PayrollHome() {
  const { data, isLoading } = useDue();
  const due = data?.workers.filter((w) => BigInt(w.toPayNow) > 0n) ?? [];
  return (
    <>
      <AppBar large title="Payroll" />
      <main className="space-y-6">
        <div className="grid grid-cols-2 gap-3 px-4">
          <Link href="/payroll/mark" className="flex flex-col gap-3 rounded-card bg-brand p-4 text-brand-ink transition active:scale-[0.98]">
            <CalendarCheck size={30} /><span className="text-lg font-semibold leading-tight">Mark attendance</span>
          </Link>
          <Link href="/payroll/workers" className="flex flex-col gap-3 rounded-card bg-brand-soft p-4 text-brand transition active:scale-[0.98]">
            <Search size={30} /><span className="text-lg font-semibold leading-tight">Search worker</span>
          </Link>
        </div>

        <div className="mx-4 grid grid-cols-2 divide-x divide-border rounded-card border border-border">
          <div className="p-4"><p className="text-xs font-medium text-muted">To pay now</p><Amount paise={data?.totalToPay ?? "0"} className="text-xl font-bold" /></div>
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
      </main>
    </>
  );
}
