"use client";
import { Download, Loader2, Printer, Share2 } from "lucide-react";
import { cn } from "@/ui/cn";
import { toast } from "@/ui/mobile/toast";
import { useBillPdf } from "../use-bill-pdf";

/** Download / Print / Share for one bill. All three act straight away. A GST invoice is always the Original copy. */
export function BillActions({ billId, number, gst }: { billId: string; number: string; gst: boolean }) {
  const copy = gst ? "original" : "none";
  const pdf = useBillPdf(billId, number, copy);
  const url = (download = false) => `/api/v1/bills/${billId}/pdf?copy=${copy}${download ? "&download=1" : ""}`;
  const blob = async (download = false) => { const r = await fetch(url(download)); if (!r.ok) throw new Error(); return r.blob(); };

  async function run(kind: "print" | "download" | "share") {
    try {
      if (kind === "download") {
        // Fetch first so a failure shows a message instead of a blank page, then save through a link (works on phones).
        const b = await blob(true);
        const a = document.createElement("a");
        a.href = URL.createObjectURL(b); a.download = `${number}.pdf`;
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
        return;
      }
      if (kind === "share") {
        // Sends the PDF itself (WhatsApp, Gmail, Drive…) through the phone's own share sheet.
        if (!(await pdf.share())) toast("This device can't share files, use Download PDF instead", { tone: "error" });
        return;
      }
      // Print: phones cannot print a hidden frame, so open the PDF in its own tab and print from the viewer.
      if (window.matchMedia("(pointer: coarse)").matches) { window.open(url(), "_blank"); return; }
      const b = await blob();
      const frame = document.createElement("iframe");
      frame.style.cssText = "position:fixed;width:0;height:0;border:0;opacity:0";
      frame.src = URL.createObjectURL(b);
      frame.onload = () => { frame.contentWindow?.focus(); frame.contentWindow?.print(); setTimeout(() => { frame.remove(); URL.revokeObjectURL(frame.src); }, 60_000); };
      document.body.appendChild(frame);
    } catch (e) {
      if ((e as Error)?.name !== "AbortError") toast("Could not prepare the PDF", { tone: "error" });
    }
  }

  const items = [
    { k: "download" as const, label: "Download PDF", icon: Download },
    { k: "print" as const, label: "Print", icon: Printer },
    { k: "share" as const, label: "Share", icon: Share2 },
  ];
  return (
    <div className="grid grid-cols-3 gap-2 px-4">
      {items.map(({ k, label, icon: Icon }) => {
        const busy = k === "share" && pdf.waiting;
        return (
          <button key={k} disabled={busy} onClick={() => run(k)}
            className={cn("flex h-16 flex-col items-center justify-center gap-1 rounded-xl bg-brand-soft text-sm font-semibold text-brand transition active:scale-[0.97]", busy && "opacity-60")}>
            {busy ? <Loader2 size={22} className="animate-spin" /> : <Icon size={22} />}
            {busy ? `Preparing… ${pdf.seconds}s` : label}
          </button>
        );
      })}
    </div>
  );
}
