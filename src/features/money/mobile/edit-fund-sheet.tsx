"use client";
import { useState } from "react";
import { api, ApiError } from "@/shared/api-client";
import { toast } from "@/ui/mobile/toast";
import { Button } from "@/ui/primitives/button";
import { Chip } from "@/ui/primitives/chip";
import { Field, Input } from "@/ui/primitives/input";
import { Sheet } from "@/ui/primitives/sheet";
import { useContracts, useMoneyMutation } from "../hooks";

/** Rename a fund or tag it to a contract, whenever you like (also fixes a fund entered without a contract). */
export function EditFundSheet({ fundId, name, contractId, open, onClose }: { fundId: string; name: string | null; contractId: string | null; open: boolean; onClose: () => void }) {
  const { data: contracts } = useContracts();
  const [nm, setNm] = useState(name ?? "");
  const [cid, setCid] = useState<string | null>(contractId);
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState("");
  const m = useMoneyMutation(async () => {
    const contract = adding && newName.trim() ? (await api.post<{ id: string }>("/api/v1/contracts", { name: newName.trim() })).id : cid;
    return api.patch(`/api/v1/funds/${fundId}`, { name: nm.trim() || null, contractId: contract });
  });
  return (
    <Sheet open={open} onClose={onClose} title="Edit fund">
      <div className="space-y-5">
        <Field label="Fund name"><Input value={nm} onChange={(e) => setNm(e.target.value)} placeholder="e.g. Instalment 2" /></Field>
        <div>
          <p className="mb-2 text-sm font-medium text-muted">Contract / project</p>
          <div className="flex flex-wrap gap-2">
            <Chip active={!cid && !adding} onClick={() => { setCid(null); setAdding(false); }}>None</Chip>
            {contracts?.map((c) => <Chip key={c.id} active={cid === c.id && !adding} onClick={() => { setCid(c.id); setAdding(false); }}>{c.name}</Chip>)}
            <Chip active={adding} onClick={() => { setAdding(true); setCid(null); }}>+ New contract</Chip>
          </div>
          {adding && <Input className="mt-2" placeholder="New contract name" value={newName} onChange={(e) => setNewName(e.target.value)} autoFocus />}
        </div>
        <Button full size="lg" disabled={m.isPending || (adding && !newName.trim())}
          onClick={() => m.mutate(undefined as never, { onSuccess: () => { toast("Fund updated"); onClose(); }, onError: (e) => toast(e instanceof ApiError ? e.message : "Failed", { tone: "error" }) })}>
          Save
        </Button>
      </div>
    </Sheet>
  );
}
