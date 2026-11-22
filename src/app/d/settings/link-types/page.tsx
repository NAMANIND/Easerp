"use client";
import { useState } from "react";
import { Lock, Plus } from "lucide-react";
import { useLinkTypes, useMoneyMutation } from "@/features/money/hooks";
import type { LinkType } from "@/features/money/types";
import { OwnerNotice, api, errText } from "@/features/settings/desktop/kit";
import { useMe } from "@/shared/use-me";
import { DField, DInput, Toggle } from "@/ui/desktop/controls";
import { DataTable, Modal, PageHeader, Panel } from "@/ui/desktop/page";
import { toast } from "@/ui/mobile/toast";
import { Button } from "@/ui/primitives/button";

export default function LinkTypesSettings() {
  const { data, isLoading } = useLinkTypes();
  const { can } = useMe();
  const owner = can("settings:edit");
  const [editing, setEditing] = useState<LinkType | "new" | null>(null);
  return (
    <>
      <PageHeader title="Link types" description='The kinds of link between two entries ("Paid from", "Refund of"). A type that tracks amount stops a fund being spent beyond what it holds.'
        actions={owner && <Button size="sm" onClick={() => setEditing("new")}><Plus size={16} />Add link type</Button>} />
      {!owner && <OwnerNotice what="link types" />}
      <Panel>
        <DataTable rows={data} loading={isLoading} empty="No link types." onRowClick={owner ? (r) => !r.isSystem && setEditing(r) : undefined}
          columns={[
            { key: "n", header: "Name", cell: (t) => <span className="flex items-center gap-2">{t.isSystem && <Lock size={14} className="text-muted" />}<span className={t.active ? "font-medium" : "text-muted"}>{t.name}</span></span> },
            { key: "a", header: "Tracks amount", cell: (t) => (t.tracksAmount ? "Yes" : <span className="text-muted">No</span>) },
            { key: "k", header: "Kind", cell: (t) => (t.isSystem ? <span className="text-muted">Built in. Locked.</span> : "Yours") },
            { key: "s", header: "Status", cell: (t) => (t.active ? "Active" : <span className="text-muted">Hidden</span>) },
          ]} />
      </Panel>
      {editing && <LinkTypeDialog key={editing === "new" ? "new" : editing.id} type={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
    </>
  );
}

function LinkTypeDialog({ type, onClose }: { type: LinkType | null; onClose: () => void }) {
  const [name, setName] = useState(type?.name ?? "");
  const [tracks, setTracks] = useState(type?.tracksAmount ?? false);
  const [active, setActive] = useState(type?.active ?? true);
  const m = useMoneyMutation(() => (type ? api.patch(`/api/v1/link-types/${type.id}`, { name: name.trim(), tracksAmount: tracks, active }) : api.post("/api/v1/link-types", { name: name.trim(), tracksAmount: tracks })));
  return (
    <Modal open onClose={onClose} title={type ? "Edit link type" : "Add link type"} width="max-w-md">
      <div className="space-y-4">
        <DField label="Name"><DInput value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Advance against" autoFocus /></DField>
        <label className="flex items-center justify-between gap-4 rounded-lg border border-border px-3 py-2.5"><span><span className="block text-sm font-medium">Tracks amount</span><span className="block text-xs text-muted">Links carry an amount, so a fund cannot be spent beyond what it holds.</span></span><Toggle label="Tracks amount" checked={tracks} onChange={setTracks} /></label>
        {type && <label className="flex items-center justify-between rounded-lg border border-border px-3 py-2.5"><span className="text-sm font-medium">Show in lists</span><Toggle label="Show in lists" checked={active} onChange={setActive} /></label>}
      </div>
      <div className="mt-6 flex justify-end gap-2"><Button size="sm" variant="ghost" onClick={onClose}>Cancel</Button>
        <Button size="sm" disabled={!name.trim() || m.isPending} onClick={() => m.mutate(undefined as never, { onSuccess: () => { toast("Saved"); onClose(); }, onError: (e) => toast(errText(e), { tone: "error" }) })}>Save</Button></div>
    </Modal>
  );
}
