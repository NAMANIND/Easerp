"use client";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { useCatalog, type CatalogItem } from "@/features/billing/hooks";
import { api, ApiError } from "@/shared/api-client";
import { toPaise } from "@/shared/money";
import { useMe } from "@/shared/use-me";
import { AppBar } from "@/ui/mobile/app-bar";
import { EmptyState, ListSkeleton, Row, Section } from "@/ui/mobile/list";
import { Amount } from "@/ui/mobile/money";
import { toast } from "@/ui/mobile/toast";
import { Button } from "@/ui/primitives/button";
import { Chip } from "@/ui/primitives/chip";
import { Field, Input } from "@/ui/primitives/input";
import { Sheet } from "@/ui/primitives/sheet";

const GST = ["0", "5", "12", "18", "28"];

/** Your item list: name, unit, usual rate, HSN code and GST %. Bills fill these in automatically. */
export default function ItemsPage() {
  const { data, isLoading } = useCatalog();
  const { can } = useMe();
  const [editing, setEditing] = useState<CatalogItem | "new" | null>(null);
  return (
    <>
      <AppBar back title="Items & GST rates" action={can("billing:bill") && <button aria-label="Add item" onClick={() => setEditing("new")} className="grid size-11 place-items-center rounded-full text-brand active:bg-surface"><Plus size={26} /></button>} />
      <main className="space-y-4 pb-8">
        <p className="px-5 text-sm text-muted">HSN codes and GST rates here fill in automatically when you make a bill. Confirm the real ones with your accountant.</p>
        {isLoading ? <ListSkeleton /> : !data?.length ? <EmptyState title="No items yet" hint="Add the things you sell with + so bills fill in their rate, HSN and GST." /> : (
          <Section>
            {data.map((i) => (
              <Row key={i.id} onClick={() => setEditing(i)} chevron={false} title={i.name}
                subtitle={[i.hsn && `HSN ${i.hsn}`, i.gstRate != null && `GST ${Number(i.gstRate)}%`, i.unit].filter(Boolean).join(" · ")}
                trailing={i.defaultRate ? <Amount paise={i.defaultRate} className="font-semibold" /> : undefined} />
            ))}
          </Section>
        )}
      </main>
      {editing && <ItemSheet key={editing === "new" ? "new" : editing.id} item={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
    </>
  );
}

function ItemSheet({ item, onClose }: { item: CatalogItem | null; onClose: () => void }) {
  const qc = useQueryClient();
  const [f, setF] = useState({ name: item?.name ?? "", unit: item?.unit ?? "", rate: item?.defaultRate ? String(Number(item.defaultRate) / 100) : "", hsn: item?.hsn ?? "", gst: item?.gstRate != null ? String(Number(item.gstRate)) : "" });
  const [busy, setBusy] = useState(false);
  async function save() {
    setBusy(true);
    const body = { name: f.name.trim(), unit: f.unit.trim() || "pcs", defaultRate: f.rate ? toPaise(f.rate).toString() : null, hsn: f.hsn.trim() || null, gstRate: f.gst === "" ? null : Number(f.gst) };
    try {
      if (item) await api.patch(`/api/v1/catalog/${item.id}`, body); else await api.post("/api/v1/catalog", body);
      await qc.invalidateQueries({ queryKey: ["catalog"] });
      toast("Saved"); onClose();
    } catch (e) { toast(e instanceof ApiError ? (e.fields ? Object.values(e.fields)[0]! : e.message) : "Could not save", { tone: "error" }); setBusy(false); }
  }
  return (
    <Sheet open onClose={onClose} title={item ? "Edit item" : "Add item"}>
      <div className="space-y-4">
        <Field label="Item name"><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} autoFocus /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Unit"><Input placeholder="pcs (Optional)" value={f.unit} onChange={(e) => setF({ ...f, unit: e.target.value })} /></Field>
          <Field label="Usual rate (₹)"><Input value={f.rate} inputMode="decimal" onChange={(e) => /^\d*(\.\d{0,2})?$/.test(e.target.value) && setF({ ...f, rate: e.target.value })} /></Field>
        </div>
        <Field label="HSN / SAC code"><Input value={f.hsn} inputMode="numeric" onChange={(e) => setF({ ...f, hsn: e.target.value })} /></Field>
        <div><p className="mb-2 text-sm font-medium text-muted">GST %</p><div className="flex flex-wrap gap-2"><Chip active={f.gst === ""} onClick={() => setF({ ...f, gst: "" })}>None</Chip>{GST.map((r) => <Chip key={r} active={f.gst === r} onClick={() => setF({ ...f, gst: r })}>{r}%</Chip>)}</div></div>
        <Button full size="lg" disabled={!f.name.trim() || busy} onClick={save}>Save item</Button>
      </div>
    </Sheet>
  );
}
