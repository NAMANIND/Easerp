"use client";
import { useState } from "react";
import { api, ApiError } from "@/shared/api-client";
import { toast } from "@/ui/mobile/toast";
import { Button } from "@/ui/primitives/button";
import { DField, DInput } from "@/ui/desktop/controls";
import { Modal } from "@/ui/desktop/page";
import { useMoneyMutation } from "../hooks";
import { ContractPicker } from "../mobile/pickers";

/** Rename a fund or tag it to a contract. */
export function FundEditModal({ open, onClose, fundId, name, contractId }: { open: boolean; onClose: () => void; fundId: string; name: string | null; contractId: string | null }) {
  const [nm, setNm] = useState(name ?? "");
  const [cid, setCid] = useState(contractId ?? "");
  const m = useMoneyMutation(() => api.patch(`/api/v1/funds/${fundId}`, { name: nm.trim() || null, contractId: cid || null }));
  return (
    <Modal open={open} onClose={onClose} title="Edit fund" width="max-w-md">
      <div className="space-y-4">
        <DField label="Fund name" hint="Leave empty for an automatic name."><DInput value={nm} onChange={(e) => setNm(e.target.value)} placeholder="e.g. Instalment 2" autoFocus /></DField>
        <div><span className="mb-1.5 block text-sm font-medium">Contract / project</span><ContractPicker dense value={cid} onChange={setCid} /></div>
        <div className="flex justify-end gap-2">
          <Button size="sm" variant="ghost" onClick={onClose}>Cancel</Button>
          <Button size="sm" disabled={m.isPending}
            onClick={() => m.mutate(undefined as never, { onSuccess: () => { toast("Fund updated"); onClose(); }, onError: (e) => toast(e instanceof ApiError ? e.message : "Failed", { tone: "error" }) })}>Save</Button>
        </div>
      </div>
    </Modal>
  );
}
