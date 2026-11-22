"use client";
import { useState } from "react";
import { api, ApiError } from "@/shared/api-client";
import { toast } from "@/ui/mobile/toast";
import { Button } from "@/ui/primitives/button";
import { DField, DInput, DSelect } from "@/ui/desktop/controls";
import { Modal } from "@/ui/desktop/page";
import { useContracts, useMoneyMutation } from "../hooks";

const NEW = "__new__";

/** Rename a fund or tag it to a contract. */
export function FundEditModal({ open, onClose, fundId, name, contractId }: { open: boolean; onClose: () => void; fundId: string; name: string | null; contractId: string | null }) {
  const { data: contracts } = useContracts();
  const [nm, setNm] = useState(name ?? "");
  const [cid, setCid] = useState(contractId ?? "");
  const [newName, setNewName] = useState("");
  const m = useMoneyMutation(async () => {
    const contract = cid === NEW ? (await api.post<{ id: string }>("/api/v1/contracts", { name: newName.trim() })).id : cid || null;
    return api.patch(`/api/v1/funds/${fundId}`, { name: nm.trim() || null, contractId: contract });
  });
  return (
    <Modal open={open} onClose={onClose} title="Edit fund" width="max-w-md">
      <div className="space-y-4">
        <DField label="Fund name" hint="Leave empty for an automatic name."><DInput value={nm} onChange={(e) => setNm(e.target.value)} placeholder="e.g. Instalment 2" autoFocus /></DField>
        <DField label="Contract / project">
          <DSelect value={cid} onChange={(e) => setCid(e.target.value)}><option value="">None</option>{contracts?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}<option value={NEW}>+ New contract…</option></DSelect>
        </DField>
        {cid === NEW && <DField label="New contract name"><DInput value={newName} onChange={(e) => setNewName(e.target.value)} /></DField>}
        <div className="flex justify-end gap-2">
          <Button size="sm" variant="ghost" onClick={onClose}>Cancel</Button>
          <Button size="sm" disabled={m.isPending || (cid === NEW && !newName.trim())}
            onClick={() => m.mutate(undefined as never, { onSuccess: () => { toast("Fund updated"); onClose(); }, onError: (e) => toast(e instanceof ApiError ? e.message : "Failed", { tone: "error" }) })}>Save</Button>
        </div>
      </div>
    </Modal>
  );
}
