"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useBillingMutation } from "../hooks";
import type { CustomerDetail } from "../types";
import { api, ApiError } from "@/shared/api-client";
import { checkGstin } from "@/shared/gst";
import { toPaise } from "@/shared/money";
import { toast } from "@/ui/mobile/toast";
import { Button } from "@/ui/primitives/button";
import { Field, Input } from "@/ui/primitives/input";
import { RecordActions } from "@/ui/record-actions";
import { Sheet } from "@/ui/primitives/sheet";

/** Edit a customer: contact, GSTIN (state and PAN fill from it), credit days, old balance, notes. */
export function CustomerSheet({ customer, open, onClose }: { customer: CustomerDetail; open: boolean; onClose: () => void }) {
  const [f, setF] = useState({
    name: customer.name, phone: customer.phone ?? "", address: customer.address ?? "", gstin: customer.gstin ?? "",
    creditDays: customer.creditDays == null ? "" : String(customer.creditDays), opening: String(Number(customer.openingBalance) / 100 || ""), notes: customer.notes ?? "",
  });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF((v) => ({ ...v, [k]: e.target.value }));
  const router = useRouter();
  const g = f.gstin.trim() ? checkGstin(f.gstin.trim().toUpperCase()) : null;
  const m = useBillingMutation(() => api.patch(`/api/v1/customers/${customer.id}`, {
    name: f.name.trim(), phone: f.phone.trim() || null, address: f.address.trim() || null,
    gstin: f.gstin.trim() ? f.gstin.trim().toUpperCase() : null,
    // changing the GSTIN re-derives state and PAN on the server
    ...(g?.valid ? { stateCode: g.stateCode, pan: g.pan } : f.gstin.trim() ? {} : { stateCode: null, pan: null }),
    creditDays: f.creditDays === "" ? null : Number(f.creditDays), openingBalance: toPaise(f.opening || "0").toString(), notes: f.notes.trim() || null,
  }));
  const archive = useBillingMutation((b: { active: boolean }) => api.patch(`/api/v1/customers/${customer.id}`, b));
  const remove = useBillingMutation(() => api.delete(`/api/v1/customers/${customer.id}`));
  return (
    <Sheet open={open} onClose={onClose} title="Edit customer">
      <div className="space-y-4">
        <Field label="Name"><Input value={f.name} onChange={set("name")} /></Field>
        <Field label="Phone"><Input value={f.phone} onChange={set("phone")} inputMode="tel" /></Field>
        <Field label="Address"><textarea value={f.address} onChange={set("address")} rows={2} className="w-full rounded-xl border border-border bg-bg px-4 py-3 text-base outline-none focus:border-brand focus:ring-2 focus:ring-brand/20" /></Field>
        <Field label="Customer's GSTIN (optional)" error={g && !g.valid ? g.reason : undefined}>
          <Input value={f.gstin} onChange={(e) => setF((v) => ({ ...v, gstin: e.target.value.toUpperCase() }))} maxLength={15} autoCapitalize="characters" />
        </Field>
        {g?.valid && <p className="-mt-2 rounded-xl bg-brand-soft px-4 py-2.5 text-sm text-brand">Valid · {g.stateName} · PAN {g.pan}. Filled in automatically.</p>}
        <div className="grid grid-cols-2 gap-3">
          <Field label="Credit days"><Input value={f.creditDays} onChange={(e) => /^\d*$/.test(e.target.value) && set("creditDays")(e)} inputMode="numeric" placeholder="Org default" /></Field>
          <Field label="Old dues (₹)"><Input value={f.opening} onChange={(e) => /^\d*(\.\d{0,2})?$/.test(e.target.value) && set("opening")(e)} inputMode="decimal" /></Field>
        </div>
        <Field label="Notes"><Input value={f.notes} onChange={set("notes")} /></Field>
        <Button full size="lg" disabled={!f.name.trim() || (!!g && !g.valid) || m.isPending}
          onClick={() => m.mutate(undefined as never, { onSuccess: () => { toast("Customer saved"); onClose(); }, onError: (e) => toast(e instanceof ApiError ? (e.fields ? Object.values(e.fields)[0]! : e.message) : "Could not save", { tone: "error" }) })}>
          Save customer
        </Button>
        <RecordActions noun="customer" busy={m.isPending}
          archiveLabel={customer.active === false ? "Restore" : "Archive"}
          archiveHint={customer.active === false ? "Archived: hidden from new bills and challans. Their history is kept." : "Hides them from new bills and challans. Bills, payments and history stay."}
          onArchive={async () => { await archive.mutateAsync({ active: customer.active === false }); onClose(); }}
          onDelete={async () => { await remove.mutateAsync(undefined as never); onClose(); router.replace("/billing/customers"); }} />
      </div>
    </Sheet>
  );
}
