"use client";
import Link from "next/link";
import { use, useState } from "react";
import { Plus } from "lucide-react";
import { useSites, useWorkers } from "@/features/payroll/hooks";
import { SiteAssignmentSheet } from "@/features/payroll/mobile/worker-edit";
import { AppBar } from "@/ui/mobile/app-bar";
import { Avatar, EmptyState, ListSkeleton, Row, Section } from "@/ui/mobile/list";
import { Amount } from "@/ui/mobile/money";
import { Input } from "@/ui/primitives/input";
import { Sheet } from "@/ui/primitives/sheet";

/** Workers at one site with their rate and pay cycle. Change a rate, change the cycle, remove someone, add an existing worker. */
export default function SiteWorkers({ params }: { params: Promise<{ siteId: string }> }) {
  const { siteId } = use(params);
  const { data: sites } = useSites();
  const { data: workers, isLoading } = useWorkers({ q: "", filter: "all", siteId });
  const [edit, setEdit] = useState<{ workerId: string; name: string } | null>(null);
  const [adding, setAdding] = useState(false);
  const [add, setAdd] = useState<{ workerId: string; name: string } | null>(null);
  const siteName = sites?.find((s) => s.id === siteId)?.name ?? "Site";
  const current = edit ? workers?.find((w) => w.id === edit.workerId)?.sites.find((s) => s.siteId === siteId) : undefined;

  return (
    <>
      <AppBar back title={siteName} action={<button aria-label="Add worker to site" onClick={() => setAdding(true)} className="grid size-11 place-items-center rounded-full text-brand active:bg-surface"><Plus size={26} /></button>} />
      <main className="space-y-4">
        {isLoading ? <ListSkeleton /> : !workers?.length ? <EmptyState title="No workers here yet" hint="Add an existing worker with +, or create a new person." action={<Link href="/payroll/workers/new" className="font-semibold text-brand">Add a new worker</Link>} /> : (
          <Section>
            {workers.map((w) => {
              const a = w.sites.find((s) => s.siteId === siteId);
              return <Row key={w.id} onClick={() => setEdit({ workerId: w.id, name: w.name })} chevron={false} leading={<Avatar name={w.name} />} title={w.name} subtitle={a?.cycle.toLowerCase()}
                trailing={a?.ratePerDay ? <span><Amount paise={a.ratePerDay} className="font-semibold" /><span className="text-xs text-muted"> /day</span></span> : undefined} />;
            })}
          </Section>
        )}
      </main>

      {edit && current && <SiteAssignmentSheet key={edit.workerId} workerId={edit.workerId} siteId={siteId} current={{ siteName, cycle: current.cycle, ratePerDay: current.ratePerDay, active: true }} open onClose={() => setEdit(null)} />}
      {adding && <PickWorker siteId={siteId} onPick={(w) => { setAdding(false); setAdd(w); }} onClose={() => setAdding(false)} />}
      {add && <SiteAssignmentSheet key={add.workerId} workerId={add.workerId} siteId={siteId} open onClose={() => setAdd(null)} />}
    </>
  );
}

function PickWorker({ siteId, onPick, onClose }: { siteId: string; onPick: (w: { workerId: string; name: string }) => void; onClose: () => void }) {
  const [q, setQ] = useState("");
  const { data } = useWorkers({ q, filter: "all" });
  const here = useWorkers({ q: "", filter: "all", siteId }).data;
  const list = (data ?? []).filter((w) => !here?.some((h) => h.id === w.id));
  return (
    <Sheet open onClose={onClose} title="Add an existing worker">
      <div className="space-y-4">
        <Input placeholder="Search worker" value={q} onChange={(e) => setQ(e.target.value)} autoFocus />
        <div className="max-h-72 divide-y divide-border overflow-y-auto rounded-xl border border-border">
          {list.map((w) => <button key={w.id} onClick={() => onPick({ workerId: w.id, name: w.name })} className="flex w-full items-center gap-3 px-4 py-3 text-left"><Avatar name={w.name} /><span className="font-medium">{w.name}</span></button>)}
          {list.length === 0 && <p className="px-4 py-3 text-sm text-muted">Nobody else to add.</p>}
        </div>
        <Link href="/payroll/workers/new" className="block text-center font-semibold text-brand">+ New person</Link>
      </div>
    </Sheet>
  );
}
