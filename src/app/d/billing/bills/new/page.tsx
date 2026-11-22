"use client";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { BillEditor } from "@/features/billing/desktop/bill-editor";
import { PageHeader } from "@/ui/desktop/page";

function Page() {
  const params = useSearchParams();
  const customerId = params.get("customerId") ?? undefined;
  const mode = params.get("mode") === "free" ? "free" : params.get("mode") === "challans" ? "challans" : undefined;
  return (
    <>
      <PageHeader title="Make bill" description="Fill in the left side. The bill on the right updates as you type." />
      <BillEditor presetCustomer={customerId} presetMode={mode} />
    </>
  );
}
export default function NewBillPage() { return <Suspense><Page /></Suspense>; }
