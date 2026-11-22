"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useBillingMutation } from "@/features/billing/hooks";
import { api, ApiError } from "@/shared/api-client";
import { toPaise } from "@/shared/money";
import { AppBar } from "@/ui/mobile/app-bar";
import { toast } from "@/ui/mobile/toast";
import { Button } from "@/ui/primitives/button";
import { Field, Input } from "@/ui/primitives/input";

export default function NewCustomer() {
  const router = useRouter();
  const [f, setF] = useState({ name: "", phone: "", gstin: "", opening: "" });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF((s) => ({ ...s, [k]: e.target.value }));
  const m = useBillingMutation(() => api.post<{ id: string }>("/api/v1/customers", {
    name: f.name, phone: f.phone || undefined, gstin: f.gstin || undefined, openingBalance: f.opening ? toPaise(f.opening).toString() : undefined,
  }));
  return (
    <>
      <AppBar back title="Add customer" />
      <main className="space-y-5 px-4 pb-32 pt-2">
        <Field label="Name"><Input value={f.name} onChange={set("name")} autoFocus /></Field>
        <Field label="Phone (optional)"><Input value={f.phone} onChange={set("phone")} inputMode="tel" /></Field>
        <Field label="GSTIN (optional)"><Input value={f.gstin} onChange={set("gstin")} autoCapitalize="characters" maxLength={15} /></Field>
        <Field label="Old dues before Easerp (₹, optional)"><Input value={f.opening} onChange={(e) => /^\d*(\.\d{0,2})?$/.test(e.target.value) && set("opening")(e)} inputMode="decimal" /></Field>
      </main>
      <div className="pb-safe fixed inset-x-0 bottom-0 z-40 mx-auto max-w-md border-t border-border bg-bg/95 p-4 backdrop-blur">
        <Button full size="lg" disabled={!f.name.trim() || m.isPending}
          onClick={() => m.mutate(undefined as never, { onSuccess: (c) => { toast("Customer added"); router.replace(`/billing/customers/${(c as { id: string }).id}`); }, onError: (e) => toast(e instanceof ApiError ? (e.fields?.gstin ?? e.message) : "Failed", { tone: "error" }) })}>
          Save customer
        </Button>
      </div>
    </>
  );
}
