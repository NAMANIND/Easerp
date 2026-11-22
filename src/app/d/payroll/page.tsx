"use client";
import { Can } from "@/ui/can";
import Link from "next/link";
import { useState } from "react";
import { CalendarCheck } from "lucide-react";
import { PayoutDialog } from "@/features/payroll/desktop/dialogs";
import { useDue, useOverview } from "@/features/payroll/hooks";
import { isoDate } from "@/shared/dates";
import { Amount } from "@/ui/mobile/money";
import { Button } from "@/ui/primitives/button";
import { DataTable, PageHeader, Panel, StatCard } from "@/ui/desktop/page";
import { InitialAvatar } from "@/ui/desktop/payroll-bits";
import { useRouter } from "next/navigation";

/** Payroll overview: what is owed, who to pay, and which sites are marked today. */
export default function PayrollOverview() {
  const router = useRouter();
  const today = isoDate();
  const due = useDue();
  const overview = useOverview(today);
  const [pay, setPay] = useState<{ id: string; name: string } | null>(null);
  const waiting = due.data?.workers.filter((w) => BigInt(w.toPayNow) > 0n) ?? [];

  return (
    <>
      <PageHeader title="Payroll" description="Attendance, workers and what you owe them."
        actions={<><Link href="/payroll/workers"><Button size="sm" variant="outline">Workers</Button></Link><Can p="payroll:attendance"><Link href="/payroll/attendance"><Button size="sm"><CalendarCheck size={16} />Mark attendance</Button></Link></Can></>} />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="To pay now" loading={due.isLoading} value={due.data && <Amount paise={due.data.totalToPay} />} />
        <StatCard label="Advances out" loading={due.isLoading} value={due.data && <Amount paise={due.data.advancesOut} />} hint="Recovered from the next payout" />
        <StatCard label="Workers waiting" loading={due.isLoading} value={due.data && waiting.length} />
        <StatCard label="Sites marked today" loading={overview.isLoading} value={overview.data && `${overview.data.sitesDone} of ${overview.data.sitesTotal}`} />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-5">
        <Panel title="Payments due" className="xl:col-span-3" action={<Link href="/payroll/workers" className="text-sm font-medium text-brand">All workers</Link>}>
          <DataTable rows={waiting} loading={due.isLoading} empty="Nobody is waiting for pay. Marked days become payable when their pay period ends."
            onRowClick={(w) => router.push(`/payroll/workers/${w.id}`)}
            columns={[
              { key: "name", header: "Worker", cell: (w) => <div className="flex items-center gap-3"><InitialAvatar name={w.name} /><div><p className="font-medium">{w.name}</p>{w.phone && <p className="text-xs text-muted">{w.phone}</p>}</div></div> },
              { key: "upcoming", header: "Upcoming", cell: (w) => BigInt(w.upcoming) > 0n ? <Amount paise={w.upcoming} className="text-muted" /> : <span className="text-muted">—</span> },
              { key: "now", header: "To pay now", align: "right", cell: (w) => <Amount paise={w.toPayNow} className="font-semibold" /> },
              { key: "act", header: "", align: "right", cell: (w) => <Button size="sm" onClick={(e) => { e.stopPropagation(); setPay({ id: w.id, name: w.name }); }}>Pay</Button> },
            ]} />
        </Panel>

        <Panel title="Attendance today" className="xl:col-span-2" action={<span className="text-sm text-muted">{new Date().toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</span>}>
          <DataTable rows={overview.data?.sites.map((s) => ({ ...s, id: s.siteId }))} loading={overview.isLoading} empty="No sites yet. Add one under Settings."
            columns={[
              { key: "site", header: "Site", cell: (s) => <div><p className="font-medium">{s.siteName}</p><p className="text-xs text-muted">{s.present} present · {s.half} half · {s.absent} absent</p></div> },
              { key: "state", header: "Status", cell: (s) => s.assigned === 0 ? <span className="text-muted">No workers</span> : s.done ? <span className="rounded-full bg-green-50 px-2.5 py-0.5 text-xs font-semibold text-success">Done</span> : <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-warning">{s.unmarked} to mark</span> },
              { key: "go", header: "", align: "right", cell: (s) => s.assigned > 0 ? <Link href={`/payroll/attendance?siteId=${s.siteId}`} className="text-sm font-medium text-brand">Mark</Link> : null },
            ]} />
        </Panel>
      </div>

      {pay && <PayoutDialog key={pay.id} workerId={pay.id} name={pay.name} open onClose={() => setPay(null)} />}
    </>
  );
}
