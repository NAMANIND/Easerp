"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { actionLabel } from "@/features/admin/audit-hooks";
import { useAdminMe, usePlans, useRecentAudit, useRecentOrgs, useStats } from "@/features/admin/hooks";
import { Button } from "@/ui/primitives/button";
import { DataTable, PageHeader, Panel, StatCard, StatusPill, relTime } from "@/ui/desktop/page";
import { Skeleton } from "@/ui/mobile/list";

/** Overview: how the platform is doing at a glance. */
export default function AdminOverview() {
  const router = useRouter();
  const me = useAdminMe();
  const stats = useStats();
  const orgs = useRecentOrgs(6);
  const audit = useRecentAudit(8);
  const plans = usePlans();
  const s = stats.data;
  const planName = (id: string | null) => (id ? plans.data?.find((p) => p.id === id)?.name ?? "Plan" : "No plan");
  const totalOrgs = s ? s.orgs.active + s.orgs.suspended + s.orgs.archived : 0;

  return (
    <>
      <PageHeader title="Overview" description="Clients, plans and recent activity across the platform."
        actions={<Link href="/admin/orgs/new"><Button size="sm"><Plus size={16} />New organization</Button></Link>} />

      {me.data && !me.data.mfaEnabled && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-5 py-3.5 text-sm">
          <span className="text-warning"><b>Two-step sign-in is off.</b> This console can see every client, so protect it with an authenticator app.</span>
          <Link href="/admin/security" className="font-semibold text-brand underline">Set it up</Link>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Active organizations" value={s?.orgs.active} loading={stats.isLoading} hint={s ? `${totalOrgs} in total` : undefined} />
        <StatCard label="Suspended" value={s?.orgs.suspended} loading={stats.isLoading} />
        <StatCard label="New this month" value={s?.orgs.newThisMonth} loading={stats.isLoading} />
        <StatCard label="People across all clients" value={s?.users} loading={stats.isLoading} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Panel title="Recently added" className="lg:col-span-2" action={<Link href="/admin/orgs" className="text-sm font-medium text-brand">View all</Link>}>
          <DataTable rows={orgs.data} loading={orgs.isLoading} empty="No organizations yet. Create the first one."
            onRowClick={(o) => router.push(`/admin/orgs/${o.id}`)}
            columns={[
              { key: "name", header: "Organization", cell: (o) => <div><p className="font-medium">{o.name}</p><p className="text-xs text-muted">{o.slug}</p></div> },
              { key: "plan", header: "Plan", cell: (o) => o.plan?.name ?? <span className="text-muted">No plan</span> },
              { key: "status", header: "Status", cell: (o) => <StatusPill status={o.status} /> },
              { key: "created", header: "Created", cell: (o) => <span className="text-muted">{relTime(o.createdAt)}</span> },
            ]} />
        </Panel>

        <Panel title="Plan mix">
          <div className="space-y-4 p-5">
            {stats.isLoading && <Skeleton className="h-24 w-full" />}
            {s?.planMix.map((m) => (
              <div key={m.planId ?? "none"}>
                <div className="mb-1 flex justify-between text-sm"><span>{planName(m.planId)}</span><span className="font-medium tabular-nums">{m.orgs}</span></div>
                <div className="h-2 overflow-hidden rounded-full bg-surface"><div className="h-full rounded-full bg-brand" style={{ width: `${totalOrgs ? (m.orgs / totalOrgs) * 100 : 0}%` }} /></div>
              </div>
            ))}
            {s && s.planMix.length === 0 && <p className="text-sm text-muted">Nothing to show yet.</p>}
          </div>
        </Panel>
      </div>

      <Panel title="Recent activity" className="mt-6" action={<Link href="/admin/audit" className="text-sm font-medium text-brand">Full audit log</Link>}>
        <ul className="divide-y divide-border">
          {audit.isLoading && Array.from({ length: 4 }, (_, i) => <li key={i} className="px-5 py-3.5"><Skeleton className="h-4 w-2/3" /></li>)}
          {audit.data?.map((a) => (
            <li key={a.id} className="flex items-center justify-between gap-4 px-5 py-3 text-sm">
              <span className="min-w-0"><span className="font-medium">{actionLabel(a.action)}</span>{a.reason && <span className="text-muted"> · {a.reason}</span>}</span>
              <span className="shrink-0 text-xs text-muted">{relTime(a.createdAt)}</span>
            </li>
          ))}
          {audit.data?.length === 0 && <li className="px-5 py-10 text-center text-sm text-muted">No activity yet.</li>}
        </ul>
      </Panel>
    </>
  );
}
