"use client";
import { Can } from "@/ui/can";
import Link from "next/link";
import { use, useState } from "react";
import { ChevronLeft, Plus, Search } from "lucide-react";
import { AddWorkerDialog, SiteDialog } from "@/features/payroll/desktop/dialogs";
import { useSites, useWorkers } from "@/features/payroll/hooks";
import type { WorkerListItem } from "@/features/payroll/types";
import { Amount } from "@/ui/mobile/money";
import { Button } from "@/ui/primitives/button";
import { DInput } from "@/ui/desktop/controls";
import { DataTable, Modal, PageHeader, Panel } from "@/ui/desktop/page";
import { InitialAvatar } from "@/ui/desktop/payroll-bits";

/** Workers at one site with rate and pay cycle: change a rate from a date, change the cycle, remove, or add someone. */
export default function SiteWorkers({ params }: { params: Promise<{ siteId: string }> }) {
  const { siteId } = use(params);
  const sites = useSites();
  const here = useWorkers({ q: "", filter: "all", siteId });
  const [edit, setEdit] = useState<WorkerListItem | null>(null);
  const [picking, setPicking] = useState(false);
  const [adding, setAdding] = useState<WorkerListItem | null>(null);
  const [creating, setCreating] = useState(false);
  const siteName = sites.data?.find((s) => s.id === siteId)?.name ?? "Site";
  const assignment = (w: WorkerListItem) => w.sites.find((s) => s.siteId === siteId);
  const current = edit ? assignment(edit) : undefined;

  return (
    <>
      <Link href="/payroll/sites" className="mb-3 inline-flex items-center gap-1 text-sm text-muted hover:text-ink"><ChevronLeft size={15} />Sites</Link>
      <PageHeader title={siteName} description="Workers assigned here with their own rate and pay cycle."
        actions={<Can p="payroll:rates"><Button size="sm" variant="outline" onClick={() => setCreating(true)}>New worker</Button><Button size="sm" onClick={() => setPicking(true)}><Plus size={16} />Add existing worker</Button></Can>} />
      <Panel>
        <DataTable rows={here.data} loading={here.isLoading} empty="Nobody is assigned here yet. Add an existing worker or create a new one."
          onRowClick={(w) => setEdit(w)}
          columns={[
            { key: "w", header: "Worker", cell: (w) => <div className="flex items-center gap-3"><InitialAvatar name={w.name} muted={!!w.leftOn} /><div><p className="font-medium">{w.name}</p>{w.phone && <p className="text-xs text-muted">{w.phone}</p>}</div></div> },
            { key: "c", header: "Pay cycle", cell: (w) => <span className="capitalize text-muted">{assignment(w)?.cycle.toLowerCase() ?? "—"}</span> },
            { key: "r", header: "Rate / day", align: "right", cell: (w) => { const a = assignment(w); return a ? <Amount paise={a.ratePerDay} className="font-semibold" /> : <span className="text-muted">—</span>; } },
            { key: "n", header: "To pay now", align: "right", cell: (w) => BigInt(w.toPayNow) > 0n ? <Amount paise={w.toPayNow} /> : <span className="text-muted">—</span> },
            { key: "p", header: "", align: "right", cell: (w) => <Link href={`/payroll/workers/${w.id}`} onClick={(e) => e.stopPropagation()} className="text-xs font-medium text-brand">Profile</Link> },
          ]} />
      </Panel>

      {edit && current && <SiteDialog key={edit.id} workerId={edit.id} siteId={siteId} current={{ siteName, cycle: current.cycle, ratePerDay: current.ratePerDay, active: true }} open onClose={() => setEdit(null)} />}
      {picking && <PickWorker siteId={siteId} onPick={(w) => { setPicking(false); setAdding(w); }} onClose={() => setPicking(false)} />}
      {adding && <SiteDialog key={adding.id} workerId={adding.id} siteId={siteId} open onClose={() => setAdding(null)} />}
      {creating && <AddWorkerDialog open onClose={() => setCreating(false)} />}
    </>
  );
}

function PickWorker({ siteId, onPick, onClose }: { siteId: string; onPick: (w: WorkerListItem) => void; onClose: () => void }) {
  const [q, setQ] = useState("");
  const all = useWorkers({ q, filter: "all" });
  const here = useWorkers({ q: "", filter: "all", siteId });
  const list = (all.data ?? []).filter((w) => !w.leftOn && !here.data?.some((h) => h.id === w.id));
  return (
    <Modal open onClose={onClose} title="Add an existing worker" width="max-w-md">
      <div className="space-y-3">
        <div className="relative"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" /><DInput value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name or phone" className="pl-9" autoFocus /></div>
        <div className="max-h-72 divide-y divide-border overflow-y-auto rounded-lg border border-border">
          {list.map((w) => <button key={w.id} onClick={() => onPick(w)} className="flex w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-surface/60"><InitialAvatar name={w.name} /><span className="text-sm font-medium">{w.name}</span><span className="ml-auto text-xs text-muted">{w.sites.map((s) => s.siteName).join(", ") || "No site yet"}</span></button>)}
          {all.isLoading && <p className="px-4 py-3 text-sm text-muted">Loading…</p>}
          {!all.isLoading && list.length === 0 && <p className="px-4 py-4 text-sm text-muted">Nobody else to add.</p>}
        </div>
      </div>
    </Modal>
  );
}
