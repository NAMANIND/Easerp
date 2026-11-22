"use client";
import Link from "next/link";
import { useState } from "react";
import { Pencil, Plus, Users } from "lucide-react";
import { AddFirmSheet, RenameFirmSheet } from "@/features/firms/mobile/firm-sheets";
import { errMsg, useFirms, useSwitchFirm } from "@/features/firms/hooks";
import type { FirmRow } from "@/features/firms/types";
import { AppBar } from "@/ui/mobile/app-bar";
import { Badge, EmptyState, ListSkeleton, Row, Section } from "@/ui/mobile/list";
import { toast } from "@/ui/mobile/toast";
import { Button } from "@/ui/primitives/button";
import { Sheet } from "@/ui/primitives/sheet";

/** Your firms: how many you have, each firm's status, and (for the primary firm's owner) add, rename and manage teams. */
export default function FirmsPage() {
  const { data, isLoading } = useFirms();
  const [adding, setAdding] = useState(false);
  const [picked, setPicked] = useState<FirmRow | null>(null);
  const [renaming, setRenaming] = useState<FirmRow | null>(null);
  const cap = data?.cap;
  return (
    <>
      <AppBar back title="Firms" action={data?.canManage && cap?.canAdd && <button aria-label="Add firm" onClick={() => setAdding(true)} className="grid size-11 place-items-center rounded-full text-brand active:bg-surface"><Plus size={26} /></button>} />
      <main className="space-y-5 pb-8">
        {isLoading || !data ? <ListSkeleton rows={2} /> : (
          <>
            <div className="mx-4 rounded-card border border-border p-4">
              <p className="text-sm text-muted">Firms in {data.client.name}</p>
              <p className="text-2xl font-bold tabular-nums">{cap!.used} of {cap!.max}</p>
              <p className="mt-1 text-xs text-muted">Each firm keeps completely separate books: workers, customers, bills, funds and numbering.</p>
            </div>
            {data.canManage && (
              <div className="px-4">
                <Button full variant="soft" disabled={!cap!.canAdd} onClick={() => setAdding(true)}><Plus size={18} />Add a firm</Button>
                {!cap!.canAdd && <p className="mt-2 text-center text-xs text-muted">You have all {cap!.max} firms, so no more can be added.</p>}
              </div>
            )}
            {data.firms.length === 0 ? <EmptyState title="No firms" /> : (
              <Section>
                {data.firms.map((f) => (
                  <Row key={f.id} onClick={() => setPicked(f)}
                    title={<span className="flex items-center gap-2">{f.name}{f.isPrimary && <Badge tone="brand">Primary</Badge>}{f.status !== "ACTIVE" && <Badge tone="warning">{f.status === "SUSPENDED" ? "Suspended" : "Archived"}</Badge>}</span>}
                    subtitle={`${f.gstin ? "GSTIN set" : "No GSTIN yet"} · ${f.people} ${f.people === 1 ? "person" : "people"}${f.myRole ? ` · You: ${f.myRole}` : ""}`}
                    trailing={f.current ? <Badge tone="success">Here now</Badge> : undefined} />
                ))}
              </Section>
            )}
          </>
        )}
      </main>
      <AddFirmSheet open={adding} onClose={() => setAdding(false)} />
      <FirmActions firm={picked} canManage={!!data?.canManage} onClose={() => setPicked(null)} onRename={(f) => { setPicked(null); setRenaming(f); }} />
      {renaming && <RenameFirmSheet key={renaming.id} firm={renaming} onClose={() => setRenaming(null)} />}
    </>
  );
}

function FirmActions({ firm, canManage, onClose, onRename }: { firm: FirmRow | null; canManage: boolean; onClose: () => void; onRename: (f: FirmRow) => void }) {
  const switchTo = useSwitchFirm();
  const canOpen = !!firm && firm.status === "ACTIVE" && !!firm.myRole && !firm.current;
  return (
    <Sheet open={!!firm} onClose={onClose} title={firm?.name ?? ""}>
      {firm && (
        <div className="space-y-3">
          {firm.current && <p className="rounded-xl bg-brand-soft px-4 py-3 text-sm text-brand">You are working in this firm now.</p>}
          {canOpen && <Button full size="lg" onClick={() => switchTo(firm.id).catch((e) => toast(errMsg(e), { tone: "error" }))}>Open this firm</Button>}
          {canManage && (
            <>
              <Link href={`/settings/firms/${firm.id}`} onClick={onClose} className="flex h-12 items-center justify-center gap-2 rounded-xl bg-brand-soft font-semibold text-brand active:scale-[0.98]"><Users size={18} />Team</Link>
              <Button full variant="outline" onClick={() => onRename(firm)}><Pencil size={16} />Rename</Button>
            </>
          )}
          {!canOpen && !canManage && !firm.current && <p className="text-sm text-muted">{firm.status !== "ACTIVE" ? "This firm is not active." : "You do not have access to this firm."}</p>}
        </div>
      )}
    </Sheet>
  );
}
