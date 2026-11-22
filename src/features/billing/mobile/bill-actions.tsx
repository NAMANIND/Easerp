"use client";
import { useEffect, useRef, useState } from "react";
import { Download, Printer, Share2 } from "lucide-react";
import { toast } from "@/ui/mobile/toast";
import { Chip } from "@/ui/primitives/chip";
import { Sheet } from "@/ui/primitives/sheet";

const COPIES = [["none", "Plain"], ["original", "Original"], ["duplicate", "Duplicate"], ["triplicate", "Triplicate"], ["all", "All 3 copies"]] as const;

/** Download / Print / Share for one bill. Copy labels apply to GST invoices. */
export function BillActions({ billId, number, gst }: { billId: string; number: string; gst: boolean }) {
  const [copy, setCopy] = useState<(typeof COPIES)[number][0]>(gst ? "original" : "none");
  const [open, setOpen] = useState<null | "print" | "download" | "share">(null);
  // The PDF is fetched ahead of time. Phones only allow the share sheet straight after a tap, and the PDF can take a few
  // seconds to make, so waiting for it after the tap would make the share fail.
  const cache = useRef(new Map<string, Blob>());
  const [, bump] = useState(0);
  const prefetch = (c: string) => {
    if (cache.current.has(c)) return;
    fetch(`/api/v1/bills/${billId}/pdf?copy=${c}`).then((r) => (r.ok ? r.blob() : null)).then((b) => { if (b) { cache.current.set(c, b); bump((n) => n + 1); } }).catch(() => {});
  };
  useEffect(() => { prefetch(copy); }, [copy, billId]); // eslint-disable-line react-hooks/exhaustive-deps
  const url = (download = false) => `/api/v1/bills/${billId}/pdf?copy=${copy}${download ? "&download=1" : ""}`;
  const blob = async (download = false) => { const r = await fetch(url(download)); if (!r.ok) throw new Error(); return r.blob(); };

  async function run(kind: "print" | "download" | "share") {
    setOpen(null);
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
        const b = cache.current.get(copy);
        if (!b) { prefetch(copy); toast("Getting the PDF ready, tap Share again in a moment"); return; }
        const file = new File([b], `${number}.pdf`, { type: "application/pdf" });
        if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: `Bill ${number}` });
        else toast("This device can't share files, use Download PDF instead", { tone: "error" });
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
    <>
      <div className="grid grid-cols-3 gap-2 px-4">
        {items.map(({ k, label, icon: Icon }) => (
          <button key={k} onClick={() => (gst ? setOpen(k) : run(k))} className="flex h-16 flex-col items-center justify-center gap-1 rounded-xl bg-brand-soft text-sm font-semibold text-brand transition active:scale-[0.97]">
            <Icon size={22} />{label}
          </button>
        ))}
      </div>
      <Sheet open={open !== null} onClose={() => setOpen(null)} title="Which copy?">
        <div className="space-y-5">
          <div className="flex flex-wrap gap-2">{COPIES.map(([v, l]) => <Chip key={v} active={copy === v} onClick={() => setCopy(v)}>{l}</Chip>)}</div>
          <button onClick={() => open && run(open)} className="h-14 w-full rounded-xl bg-brand text-lg font-semibold text-brand-ink active:scale-[0.98]">
            {open === "print" ? "Print" : open === "share" ? "Share" : "Download PDF"}
          </button>
        </div>
      </Sheet>
    </>
  );
}
