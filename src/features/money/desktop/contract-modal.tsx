"use client";
import { useState } from "react";
import { api, ApiError } from "@/shared/api-client";
import { toast } from "@/ui/mobile/toast";
import { Button } from "@/ui/primitives/button";
import { DField, DInput } from "@/ui/desktop/controls";
import { Modal } from "@/ui/desktop/page";
import { useMoneyMutation } from "../hooks";

/** Create a contract, or rename an existing one. A contract is only a label that groups funds and expenses of one job. */
export function ContractModal({ open, onClose, contract, onSaved }: { open: boolean; onClose: () => void; contract?: { id: string; name: string } | null; onSaved?: (id: string) => void }) {
  const [name, setName] = useState(contract?.name ?? "");
  const m = useMoneyMutation(() => (contract ? api.patch<{ id: string }>(`/api/v1/contracts/${contract.id}`, { name: name.trim() }) : api.post<{ id: string }>("/api/v1/contracts", { name: name.trim() })));
  const save = () => m.mutate(undefined as never, { onSuccess: (r) => { toast(contract ? "Renamed" : "Contract created"); onSaved?.((r as { id: string }).id); onClose(); }, onError: (e) => toast(e instanceof ApiError ? e.message : "Failed", { tone: "error" }) });
  return (
    <Modal open={open} onClose={onClose} title={contract ? "Rename contract" : "New contract"} width="max-w-md">
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (name.trim()) save(); }}>
        <DField label="Contract or project name" hint="Use it when several payments belong to one job. You can tag funds to it any time."><DInput value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Site A – Highway job" autoFocus /></DField>
        <div className="flex justify-end gap-2"><Button type="button" size="sm" variant="ghost" onClick={onClose}>Cancel</Button><Button size="sm" disabled={!name.trim() || m.isPending}>{contract ? "Save" : "Create contract"}</Button></div>
      </form>
    </Modal>
  );
}
