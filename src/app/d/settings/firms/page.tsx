"use client";
import Link from "next/link";
import { useState } from "react";
import { Pencil, Plus, Users } from "lucide-react";
import { AddFirmDialog, RenameFirmDialog } from "@/features/firms/desktop/dialogs";
import { errMsg, useFirms, useSwitchFirm } from "@/features/firms/hooks";
import type { FirmRow } from "@/features/firms/types";
import { DataTable, PageHeader, Panel } from "@/ui/desktop/page";
import { toast } from "@/ui/mobile/toast";
import { Button } from "@/ui/primitives/button";

const pill = (text: string, tone: string) => <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${tone}`}>{text}</span>;

/** Your firms: usage, status, and (for the primary firm's owner) add, rename and manage each firm's team. */
export default function FirmsPage() {
  const { data, isLoading } = useFirms();
  const switchTo = useSwitchFirm();
  const [adding, setAdding] = useState(false);
  const [renaming, setRenaming] = useState<FirmRow | null>(null);
  const cap = data?.cap;
  const open = (f: FirmRow) => switchTo(f.id).catch((e) => toast(errMsg(e), { tone: "error" }));
  return (
    <>
      <PageHeader title="Firms" description="Each firm keeps completely separate books: its own workers, customers, bills, funds and numbering. Switch between them from the top of the sidebar."
        actions={data?.canManage && cap && <Button size="sm" disabled={!cap.canAdd} onClick={() => setAdding(true)}><Plus size={16} />Add firm</Button>} />
      {cap && <p className="mb-4 text-sm text-muted"><b className="text-ink">{cap.used} of {cap.max}</b> firms in use{data?.canManage && !cap.canAdd ? ". You have all of them, so no more can be added." : "."}</p>}
      <Panel>
        <DataTable rows={data?.firms} loading={isLoading} empty="No firms."
          columns={[
            { key: "n", header: "Firm", cell: (f: FirmRow) => <div className="flex items-center gap-2"><span className="font-medium">{f.name}</span>{f.isPrimary && pill("Primary", "bg-brand-soft text-brand")}{f.current && pill("Here now", "bg-green-50 text-success")}{f.status !== "ACTIVE" && pill(f.status === "SUSPENDED" ? "Suspended" : "Archived", "bg-amber-50 text-warning")}</div> },
            { key: "g", header: "GSTIN", cell: (f) => (f.gstin ? <span className="font-mono text-xs">{f.gstin}</span> : <span className="text-muted">Not set</span>) },
            { key: "p", header: "People", cell: (f) => f.people },
            { key: "r", header: "Your role", cell: (f) => f.myRole ?? <span className="text-muted">No access</span> },
            { key: "a", header: "", align: "right", cell: (f) => (
              <div className="flex justify-end gap-2">
                {f.status === "ACTIVE" && f.myRole && !f.current && <Button size="sm" variant="outline" onClick={() => open(f)}>Open</Button>}
                {data?.canManage && <Link href={`/settings/firms/${f.id}`}><Button size="sm" variant="outline"><Users size={14} />Team</Button></Link>}
                {data?.canManage && <Button size="sm" variant="ghost" aria-label={`Rename ${f.name}`} onClick={() => setRenaming(f)}><Pencil size={14} /></Button>}
              </div>
            ) },
          ]} />
      </Panel>
      <AddFirmDialog open={adding} onClose={() => setAdding(false)} />
      {renaming && <RenameFirmDialog key={renaming.id} firm={renaming} onClose={() => setRenaming(null)} />}
    </>
  );
}
