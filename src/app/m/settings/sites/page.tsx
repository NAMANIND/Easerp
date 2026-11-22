"use client";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { useSites } from "@/features/payroll/hooks";
import { api, ApiError } from "@/shared/api-client";
import { useMe } from "@/shared/use-me";
import { AppBar } from "@/ui/mobile/app-bar";
import { EmptyState, ListSkeleton, Row, Section } from "@/ui/mobile/list";
import { toast } from "@/ui/mobile/toast";
import { Button } from "@/ui/primitives/button";
import { Field, Input } from "@/ui/primitives/input";
import { Sheet } from "@/ui/primitives/sheet";

export default function SitesPage() {
  const { data, isLoading } = useSites();
  const { can } = useMe();
  const qc = useQueryClient();
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  async function add() {
    setBusy(true);
    try { await api.post("/api/v1/sites", { name: name.trim() }); await qc.invalidateQueries({ queryKey: ["sites"] }); toast("Site added"); setName(""); setAdding(false); }
    catch (e) { toast(e instanceof ApiError ? e.message : "Could not add", { tone: "error" }); }
    setBusy(false);
  }
  return (
    <>
      <AppBar back title="Sites" action={can("settings:edit") && <button aria-label="Add site" onClick={() => setAdding(true)} className="grid size-11 place-items-center rounded-full text-brand active:bg-surface"><Plus size={26} /></button>} />
      <main className="space-y-4">
        {isLoading ? <ListSkeleton rows={3} /> : !data?.length ? <EmptyState title="No sites yet" hint="Add each place your workers go to." /> : <Section>{data.map((s) => <Row key={s.id} chevron={false} title={s.name} />)}</Section>}
      </main>
      <Sheet open={adding} onClose={() => setAdding(false)} title="Add site">
        <div className="space-y-4"><Field label="Site name"><Input value={name} onChange={(e) => setName(e.target.value)} autoFocus /></Field><Button full size="lg" disabled={!name.trim() || busy} onClick={add}>Add site</Button></div>
      </Sheet>
    </>
  );
}
