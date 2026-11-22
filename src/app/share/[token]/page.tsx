"use client";
import { use, useEffect, useState } from "react";
import { Download, FileText } from "lucide-react";
import { BillPreview, type PreviewBill } from "@/features/billing/mobile/bill-preview";

interface Shared { business: string; cancelled: boolean; bill: PreviewBill & { payment?: { paid: string; outstanding: string; status: string }; amountInWords?: string } }

/** What a customer sees when they open a shared bill link: no login, just the bill and a PDF button. */
export default function SharedBillPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = use(params);
  const [data, setData] = useState<Shared | null>(null);
  const [state, setState] = useState<"loading" | "ok" | "gone">("loading");

  useEffect(() => {
    let live = true;
    fetch(`/api/public/bills/${encodeURIComponent(token)}`).then(async (r) => {
      if (!live) return;
      if (!r.ok) return setState("gone");
      setData((await r.json()).data);
      setState("ok");
    }).catch(() => live && setState("gone"));
    return () => { live = false; };
  }, [token]);

  if (state === "loading") return <main className="grid min-h-dvh place-items-center text-sm text-muted">Loading…</main>;
  if (state === "gone" || !data) {
    return (
      <main className="mx-auto grid min-h-dvh max-w-sm place-items-center px-6 text-center">
        <div><span className="mx-auto mb-4 grid size-14 place-items-center rounded-full bg-surface text-muted"><FileText /></span>
          <h1 className="text-xl font-semibold">This link has expired</h1><p className="mt-1 text-sm text-muted">Ask the sender to share the bill again.</p></div>
      </main>
    );
  }
  return (
    <main className="mx-auto max-w-lg space-y-5 px-4 py-8">
      <header className="text-center"><p className="text-sm text-muted">Bill from</p><h1 className="text-2xl font-bold tracking-tight">{data.business}</h1></header>
      {data.cancelled && <p className="rounded-xl bg-red-50 px-4 py-3 text-center text-sm font-medium text-danger">This bill has been cancelled.</p>}
      <div className="-mx-4"><BillPreview bill={data.bill} /></div>
      {!data.cancelled && (
        <a href={`/api/public/bills/${encodeURIComponent(token)}/pdf?download=1`} className="flex h-14 items-center justify-center gap-2 rounded-xl bg-brand text-lg font-semibold text-brand-ink active:scale-[0.98]"><Download size={20} />Download PDF</a>
      )}
      <p className="text-center text-xs text-muted">Shared with Easerp</p>
    </main>
  );
}
