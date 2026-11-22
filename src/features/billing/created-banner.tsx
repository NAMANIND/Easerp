"use client";
import { Suspense } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { CheckCircle2, Share2, X } from "lucide-react";
import { shareBill } from "@/features/share/bill-share";

function Banner({ bill }: { bill: { id: string; number: string } }) {
  const params = useSearchParams();
  const router = useRouter();
  const path = usePathname();
  if (params.get("created") !== "1") return null;
  return (
    <div role="status" className="mb-4 flex items-center gap-3 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-success">
      <CheckCircle2 size={20} className="shrink-0" />
      <p className="min-w-0 flex-1"><span className="font-semibold">Bill {bill.number} is ready.</span> <span className="text-success/80">Send it to your customer, or record a payment below.</span></p>
      <button onClick={() => shareBill(bill)} className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-success px-3 py-1.5 font-semibold text-white active:scale-95"><Share2 size={14} />Share</button>
      <button onClick={() => router.replace(path)} aria-label="Dismiss" className="grid size-7 shrink-0 place-items-center rounded-full hover:bg-green-100"><X size={16} /></button>
    </div>
  );
}

/** Shown once on the bill page right after a bill is created (the URL carries ?created=1). */
export const CreatedBanner = ({ bill }: { bill: { id: string; number: string } }) => <Suspense><Banner bill={bill} /></Suspense>;
