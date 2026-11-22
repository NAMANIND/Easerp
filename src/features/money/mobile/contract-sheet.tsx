"use client";
import { useState } from "react";
import { api, ApiError } from "@/shared/api-client";
import { toast } from "@/ui/mobile/toast";
import { Button } from "@/ui/primitives/button";
import { Field, Input } from "@/ui/primitives/input";
import { Sheet } from "@/ui/primitives/sheet";
import { useMoneyMutation } from "../hooks";

/** Create a contract, or rename an existing one. A contract is only a label that groups funds of one job. */
export function ContractSheet({ contract, open, onClose, onSaved }: { contract?: { id: string; name: string }; open: boolean; onClose: () => void; onSaved?: (id: string) => void }) {
  const [name, setName] = useState(contract?.name ?? "");
  const m = useMoneyMutation(() => (contract ? api.patch<{ id: string }>(`/api/v1/contracts/${contract.id}`, { name: name.trim() }) : api.post<{ id: string }>("/api/v1/contracts", { name: name.trim() })));
  return (
    <Sheet open={open} onClose={onClose} title={contract ? "Rename contract" : "New contract"}>
      <div className="space-y-5">
        <Field label="Contract or project name"><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Site A – Highway job" autoFocus /></Field>
        <p className="text-sm text-muted">Use it when several payments belong to one job. You can tag funds to it any time.</p>
        <Button full size="lg" disabled={!name.trim() || m.isPending}
          onClick={() => m.mutate(undefined as never, { onSuccess: (r) => { toast(contract ? "Renamed" : "Contract created"); onSaved?.((r as { id: string }).id); onClose(); if (!contract) setName(""); }, onError: (e) => toast(e instanceof ApiError ? e.message : "Failed", { tone: "error" }) })}>
          {contract ? "Save" : "Create contract"}
        </Button>
      </div>
    </Sheet>
  );
}
