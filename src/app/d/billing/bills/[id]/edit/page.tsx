"use client";
import { use } from "react";
import { BillEditor } from "@/features/billing/desktop/bill-editor";
import { useBill } from "@/features/billing/hooks";
import { PageHeader } from "@/ui/desktop/page";

export default function EditBillPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data: bill, isLoading } = useBill(id);
  return (
    <>
      <PageHeader title={bill ? `Edit ${bill.number}` : "Edit bill"} description="Nothing changes until you press Save changes." />
      {isLoading || !bill ? <p className="py-20 text-center text-sm text-muted">Loading…</p> : bill.status === "VOID" ? <p className="py-20 text-center text-sm text-muted">A deleted bill cannot be edited.</p> : <BillEditor key={bill.id + bill.total} bill={bill} />}
    </>
  );
}
