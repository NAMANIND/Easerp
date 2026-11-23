"use client";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import type { CatalogItem } from "@/features/billing/hooks";
import { OwnerNotice, api, errText } from "@/features/settings/desktop/kit";
import { toPaise } from "@/shared/money";
import { useMe } from "@/shared/use-me";
import { DField, DInput, Toggle } from "@/ui/desktop/controls";
import { DataTable, Modal, PageHeader, Panel } from "@/ui/desktop/page";
import { Amount } from "@/ui/mobile/money";
import { toast } from "@/ui/mobile/toast";
import { Button } from "@/ui/primitives/button";
import { Chip } from "@/ui/primitives/chip";

type Item = CatalogItem & { active?: boolean };
const GST = ["0", "5", "12", "18", "28"];

export default function ItemsSettings() {
  const { can } = useMe();
  const owner = can("billing:bill");
  const { data, isLoading } = useQuery({ queryKey: ["catalog", "all"], queryFn: async () => (await api.list<Item>("/api/v1/catalog?limit=100")).items });
  const [editing, setEditing] = useState<Item | "new" | null>(null);
  return (
    <>
      <PageHeader title="Items & GST rates" description="HSN codes and GST rates here fill in automatically when you make a bill. Confirm the real ones with your accountant."
        actions={owner && <Button size="sm" onClick={() => setEditing("new")}><Plus size={16} />Add item</Button>} />
      {!owner && <OwnerNotice what="the item list" />}
      <Panel>
        <DataTable rows={data} loading={isLoading} empty="No items yet. Add what you sell so bills fill in the rate, HSN and GST." onRowClick={owner ? (r) => setEditing(r) : undefined}
          columns={[
            { key: "name", header: "Item", cell: (i) => <span className={i.active === false ? "text-muted" : "font-medium"}>{i.name}</span> },
            { key: "unit", header: "Unit", cell: (i) => i.unit },
            { key: "rate", header: "Usual rate", align: "right", cell: (i) => (i.defaultRate ? <Amount paise={i.defaultRate} /> : <span className="text-muted">—</span>) },
            { key: "hsn", header: "HSN / SAC", cell: (i) => i.hsn ?? <span className="text-muted">—</span> },
            { key: "gst", header: "GST", cell: (i) => (i.gstRate != null ? `${Number(i.gstRate)}%` : <span className="text-muted">—</span>) },
            { key: "st", header: "Status", cell: (i) => (i.active === false ? <span className="text-muted">Hidden</span> : "Active") },
          ]} />
      </Panel>
      {editing && <ItemDialog key={editing === "new" ? "new" : editing.id} item={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
    </>
  );
}

function ItemDialog({ item, onClose }: { item: Item | null; onClose: () => void }) {
  const qc = useQueryClient();
  const [f, setF] = useState({ name: item?.name ?? "", unit: item?.unit ?? "", rate: item?.defaultRate ? String(Number(item.defaultRate) / 100) : "", hsn: item?.hsn ?? "", gst: item?.gstRate != null ? String(Number(item.gstRate)) : "", active: item?.active !== false });
  const [busy, setBusy] = useState(false);
  async function save() {
    setBusy(true);
    const body = { name: f.name.trim(), unit: f.unit.trim() || "pcs", defaultRate: f.rate ? toPaise(f.rate).toString() : null, hsn: f.hsn.trim() || null, gstRate: f.gst === "" ? null : Number(f.gst), ...(item ? { active: f.active } : {}) };
    try {
      if (item) await api.patch(`/api/v1/catalog/${item.id}`, body); else await api.post("/api/v1/catalog", body);
      await qc.invalidateQueries({ queryKey: ["catalog"] });
      toast("Saved"); onClose();
    } catch (e) { toast(errText(e), { tone: "error" }); setBusy(false); }
  }
  return (
    <Modal open onClose={onClose} title={item ? "Edit item" : "Add item"}>
      <div className="grid gap-4 sm:grid-cols-2">
        <DField label="Item name" className="sm:col-span-2"><DInput value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} autoFocus /></DField>
        <DField label="Unit"><DInput placeholder="pcs (Optional)" value={f.unit} onChange={(e) => setF({ ...f, unit: e.target.value })} /></DField>
        <DField label="Usual rate (₹)"><DInput value={f.rate} inputMode="decimal" onChange={(e) => /^\d*(\.\d{0,2})?$/.test(e.target.value) && setF({ ...f, rate: e.target.value })} /></DField>
        <DField label="HSN / SAC code"><DInput value={f.hsn} inputMode="numeric" onChange={(e) => setF({ ...f, hsn: e.target.value })} /></DField>
        <div><p className="mb-2 text-sm font-medium">GST %</p><div className="flex flex-wrap gap-2"><Chip active={f.gst === ""} onClick={() => setF({ ...f, gst: "" })}>None</Chip>{GST.map((r) => <Chip key={r} active={f.gst === r} onClick={() => setF({ ...f, gst: r })}>{r}%</Chip>)}</div></div>
        {item && <label className="flex items-center justify-between rounded-lg border border-border px-3 py-2.5 sm:col-span-2"><span className="text-sm font-medium">Show in lists</span><Toggle label="Show in lists" checked={f.active} onChange={(v) => setF({ ...f, active: v })} /></label>}
      </div>
      <div className="mt-6 flex justify-end gap-2"><Button size="sm" variant="ghost" onClick={onClose}>Cancel</Button><Button size="sm" disabled={!f.name.trim() || busy} onClick={save}>Save item</Button></div>
    </Modal>
  );
}
