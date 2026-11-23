"use client";
import { useState } from "react";
import { api, ApiError } from "@/shared/api-client";
import { toast } from "@/ui/mobile/toast";
import { Button } from "@/ui/primitives/button";
import { Field, Input } from "@/ui/primitives/input";
import { Sheet } from "@/ui/primitives/sheet";
import { useMoneyMutation } from "../hooks";
import { ContractPicker } from "./pickers";

/** Rename a fund or tag it to a contract, whenever you like (also fixes a fund entered without a contract). */
export function EditFundSheet({ fundId, name, contractId, open, onClose }: { fundId: string; name: string | null; contractId: string | null; open: boolean; onClose: () => void }) {
  const [nm, setNm] = useState(name ?? "");
  const [cid, setCid] = useState<string | null>(contractId);
  const m = useMoneyMutation(() => api.patch(`/api/v1/funds/${fundId}`, { name: nm.trim() || null, contractId: cid }));
  return (
    <Sheet open={open} onClose={onClose} title="Edit fund">
      <div className="space-y-5">
        <Field label="Fund name"><Input value={nm} onChange={(e) => setNm(e.target.value)} placeholder="e.g. Instalment 2" /></Field>
        <div>
          <p className="mb-2 text-sm font-medium text-muted">Contract / project</p>
          <ContractPicker value={cid ?? ""} onChange={(id) => setCid(id || null)} />
        </div>
        <Button full size="lg" disabled={m.isPending}
          onClick={() => m.mutate(undefined as never, { onSuccess: () => { toast("Fund updated"); onClose(); }, onError: (e) => toast(e instanceof ApiError ? e.message : "Failed", { tone: "error" }) })}>
          Save
        </Button>
      </div>
    </Sheet>
  );
}
