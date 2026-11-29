"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, ApiError } from "@/shared/api-client";
import { checkGstin } from "@/shared/gst";
import { toPaise } from "@/shared/money";
import { DField, DInput, DTextarea } from "@/ui/desktop/controls";
import { Modal } from "@/ui/desktop/page";
import { toast } from "@/ui/mobile/toast";
import { Button } from "@/ui/primitives/button";
import { RecordActions } from "@/ui/record-actions";
import { useBillingMutation } from "../hooks";
import type { CustomerDetail } from "../types";

/** Add or edit a customer. GSTIN is checked as you type; the server fills state and PAN from it. */
export function CustomerDialog({ customer, open, onClose, onSaved }: { customer?: CustomerDetail; open: boolean; onClose: () => void; onSaved?: (id: string) => void }) {
  const [f, setF] = useState({
    name: customer?.name ?? "", phone: customer?.phone ?? "", address: customer?.address ?? "", gstin: customer?.gstin ?? "",
    creditDays: customer?.creditDays == null ? "" : String(customer.creditDays), opening: customer ? String(Number(customer.openingBalance) / 100 || "") : "", notes: customer?.notes ?? "",
  });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF((v) => ({ ...v, [k]: e.target.value }));
  const router = useRouter();
  const g = f.gstin.trim() ? checkGstin(f.gstin.trim().toUpperCase()) : null;
  const m = useBillingMutation(() => {
    const body = {
      name: f.name.trim(), phone: f.phone.trim() || null, address: f.address.trim() || null,
      gstin: f.gstin.trim() ? f.gstin.trim().toUpperCase() : null,
      ...(g?.valid ? { stateCode: g.stateCode, pan: g.pan } : f.gstin.trim() ? {} : { stateCode: null, pan: null }),
      creditDays: f.creditDays === "" ? null : Number(f.creditDays), openingBalance: toPaise(f.opening || "0").toString(), notes: f.notes.trim() || null,
    };
    return customer ? api.patch<{ id: string }>(`/api/v1/customers/${customer.id}`, body) : api.post<{ id: string }>("/api/v1/customers", body);
  });
  const archive = useBillingMutation((b: { active: boolean }) => api.patch(`/api/v1/customers/${customer!.id}`, b));
  const remove = useBillingMutation(() => api.delete(`/api/v1/customers/${customer!.id}`));
  return (
    <Modal open={open} onClose={onClose} title={customer ? "Edit customer" : "Add customer"} width="max-w-xl">
      <div className="grid gap-4 sm:grid-cols-2">
        <DField label="Name" className="sm:col-span-2"><DInput value={f.name} onChange={set("name")} autoFocus /></DField>
        <DField label="Phone"><DInput value={f.phone} onChange={set("phone")} inputMode="tel" /></DField>
        {customer && (
          <DField label="GSTIN (optional)" error={g && !g.valid ? g.reason : undefined} hint={g?.valid ? `Valid · ${g.stateName} · PAN ${g.pan}` : undefined}>
            <DInput value={f.gstin} onChange={(e) => setF((v) => ({ ...v, gstin: e.target.value.toUpperCase() }))} maxLength={15} />
          </DField>
        )}
        <DField label="Address" className="sm:col-span-2"><DTextarea rows={2} value={f.address} onChange={set("address")} /></DField>
        <DField label="Credit days" hint="Blank uses the business default"><DInput value={f.creditDays} onChange={(e) => /^\d*$/.test(e.target.value) && set("creditDays")(e)} inputMode="numeric" /></DField>
        <DField label="Old dues before Easerp (₹)"><DInput value={f.opening} onChange={(e) => /^\d*(\.\d{0,2})?$/.test(e.target.value) && set("opening")(e)} inputMode="decimal" /></DField>
        <DField label="Notes" className="sm:col-span-2"><DInput value={f.notes} onChange={set("notes")} /></DField>
      </div>
      {customer && (
        <div className="mt-5">
          <RecordActions noun="customer" busy={m.isPending}
            archiveLabel={customer.active === false ? "Restore" : "Archive"}
            archiveHint={customer.active === false ? "Archived: hidden from new bills and challans. Their history is kept." : "Hides them from new bills and challans. Bills, payments and history stay."}
            onArchive={async () => { await archive.mutateAsync({ active: customer.active === false }); onClose(); }}
            onDelete={async () => { await remove.mutateAsync(undefined as never); onClose(); router.replace("/billing/customers"); }} />
        </div>
      )}
      <div className="mt-6 flex justify-end gap-2">
        <Button variant="outline" size="sm" onClick={onClose}>Cancel</Button>
        <Button size="sm" disabled={!f.name.trim() || (!!g && !g.valid) || m.isPending}
          onClick={() => m.mutate(undefined as never, { onSuccess: (c) => { toast(customer ? "Customer saved" : "Customer added"); onSaved?.((c as { id: string }).id); onClose(); }, onError: (e) => toast(e instanceof ApiError ? (e.fields ? Object.values(e.fields)[0]! : e.message) : "Could not save", { tone: "error" }) })}>
          {customer ? "Save changes" : "Add customer"}
        </Button>
      </div>
    </Modal>
  );
}
