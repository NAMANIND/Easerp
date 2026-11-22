"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { MapPin } from "lucide-react";
import { useOverview, useSites } from "@/features/payroll/hooks";
import { isoDate } from "@/shared/dates";
import { Amount } from "@/ui/mobile/money";
import { Button } from "@/ui/primitives/button";
import { DataTable, PageHeader, Panel } from "@/ui/desktop/page";

/** Sites and how many workers are assigned to each. Open one to manage its workers, rates and pay cycles. */
export default function PayrollSites() {
  const router = useRouter();
  const sites = useSites();
  const overview = useOverview(isoDate());
  const stats = new Map(overview.data?.sites.map((s) => [s.siteId, s]));
  return (
    <>
      <PageHeader title="Sites" description="Where your workers are assigned. Open a site to change rates, pay cycles and who works there."
        actions={<Link href="/settings/sites"><Button size="sm" variant="outline">Manage sites</Button></Link>} />
      <Panel>
        <DataTable rows={sites.data} loading={sites.isLoading || overview.isLoading} empty="No sites yet. Add one in Settings." onRowClick={(s) => router.push(`/payroll/sites/${s.id}`)}
          columns={[
            { key: "n", header: "Site", cell: (s) => <span className="flex items-center gap-2 font-medium"><MapPin size={15} className="text-brand" />{s.name}</span> },
            { key: "w", header: "Workers", align: "right", cell: (s) => stats.get(s.id)?.assigned ?? 0 },
            { key: "t", header: "Today", cell: (s) => { const x = stats.get(s.id); return !x || x.assigned === 0 ? <span className="text-muted">—</span> : x.done ? <span className="text-success">Marked</span> : <span className="text-warning">{x.marked} of {x.assigned} marked</span>; } },
            { key: "g", header: "Wages today", align: "right", cell: (s) => { const x = stats.get(s.id); return x && BigInt(x.wages) > 0n ? <Amount paise={x.wages} /> : <span className="text-muted">—</span>; } },
          ]} />
      </Panel>
    </>
  );
}
