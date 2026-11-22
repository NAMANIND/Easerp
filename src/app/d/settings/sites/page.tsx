"use client";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { OwnerNotice, api, errText } from "@/features/settings/desktop/kit";
import { shortDate } from "@/shared/dates";
import { useMe } from "@/shared/use-me";
import { DField, DInput, DTextarea, Toggle } from "@/ui/desktop/controls";
import { DataTable, Modal, PageHeader, Panel } from "@/ui/desktop/page";
import { toast } from "@/ui/mobile/toast";
import { Button } from "@/ui/primitives/button";

interface SiteRow { id: string; name: string; address: string | null; active: boolean; createdAt: string }

export default function SitesSettings() {
  const { can } = useMe();
  const owner = can("settings:edit");
  const { data, isLoading } = useQuery({ queryKey: ["sites", "all"], queryFn: async () => (await api.list<SiteRow>("/api/v1/sites?limit=100")).items });
  const [editing, setEditing] = useState<SiteRow | "new" | null>(null);
  return (
    <>
      <PageHeader title="Sites" description="Each place your workers go to. Attendance and costs are tracked per site." actions={owner && <Button size="sm" onClick={() => setEditing("new")}><Plus size={16} />Add site</Button>} />
      {!owner && <OwnerNotice what="sites" />}
      <Panel>
        <DataTable rows={data} loading={isLoading} empty="No sites yet." onRowClick={owner ? (r) => setEditing(r) : undefined}
          columns={[
            { key: "name", header: "Site", cell: (s) => <span className={s.active ? "font-medium" : "text-muted"}>{s.name}</span> },
            { key: "addr", header: "Address", cell: (s) => s.address ?? <span className="text-muted">—</span> },
            { key: "st", header: "Status", cell: (s) => (s.active ? "Active" : <span className="text-muted">Inactive</span>) },
            { key: "c", header: "Added", cell: (s) => <span className="text-muted">{shortDate(s.createdAt)}</span> },
          ]} />
      </Panel>
      {editing && <SiteDialog key={editing === "new" ? "new" : editing.id} site={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
    </>
  );
}

function SiteDialog({ site, onClose }: { site: SiteRow | null; onClose: () => void }) {
  const qc = useQueryClient();
  const [name, setName] = useState(site?.name ?? "");
  const [address, setAddress] = useState(site?.address ?? "");
  const [active, setActive] = useState(site?.active ?? true);
  const [busy, setBusy] = useState(false);
  async function save() {
    setBusy(true);
    try {
      if (site) await api.patch(`/api/v1/sites/${site.id}`, { name: name.trim(), address: address.trim() || undefined, active });
      else await api.post("/api/v1/sites", { name: name.trim(), address: address.trim() || undefined });
      await qc.invalidateQueries({ queryKey: ["sites"] });
      toast("Saved"); onClose();
    } catch (e) { toast(errText(e), { tone: "error" }); setBusy(false); }
  }
  return (
    <Modal open onClose={onClose} title={site ? "Edit site" : "Add site"}>
      <div className="space-y-4">
        <DField label="Site name"><DInput value={name} onChange={(e) => setName(e.target.value)} autoFocus /></DField>
        <DField label="Address (optional)"><DTextarea rows={2} value={address} onChange={(e) => setAddress(e.target.value)} /></DField>
        {site && <label className="flex items-center justify-between rounded-lg border border-border px-3 py-2.5"><span><span className="block text-sm font-medium">Active</span><span className="block text-xs text-muted">Turn off a finished site. Its history stays.</span></span><Toggle label="Active" checked={active} onChange={setActive} /></label>}
      </div>
      <div className="mt-6 flex justify-end gap-2"><Button size="sm" variant="ghost" onClick={onClose}>Cancel</Button><Button size="sm" disabled={!name.trim() || busy} onClick={save}>Save</Button></div>
    </Modal>
  );
}
