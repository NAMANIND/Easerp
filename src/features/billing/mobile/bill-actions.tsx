"use client";
import { useEffect, useRef, useState } from "react";
import { Download, Loader2, Printer, Share2 } from "lucide-react";
import { cn } from "@/ui/cn";
import { toast } from "@/ui/mobile/toast";

/** Download / Print / Share for one bill. All three act straight away. A GST invoice is always the Original copy. */
export function BillActions({ billId, number, gst }: { billId: string; number: string; gst: boolean }) {
  const copy = gst ? "original" : "none";
  // The PDF is fetched ahead of time. Phones only allow the share sheet straight after a tap, and the PDF can take a few
  // seconds to make, so waiting for it after the tap would make the share fail.
  const cache = useRef(new Map<string, Blob>());
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const prefetch = (c: string) => {
    if (cache.current.has(c)) { setState("ready"); return; }
    setState("loading");
    fetch(`/api/v1/bills/${billId}/pdf?copy=${c}`).then((r) => (r.ok ? r.blob() : null)).then((b) => { if (b) { cache.current.set(c, b); setState("ready"); } else setState("error"); }).catch(() => setState("error"));
  };
  useEffect(() => { prefetch(copy); }, [copy, billId]); // eslint-disable-line react-hooks/exhaustive-deps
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
        const b = cache.current.get(copy);
        if (!b) { prefetch(copy); return; }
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
    <div className="grid grid-cols-3 gap-2 px-4">
      {items.map(({ k, label, icon: Icon }) => {
        // Share needs the PDF in hand (the phone only opens its share sheet straight after a tap), so it waits for it.
        const wait = k === "share" && state === "loading";
        const retry = k === "share" && state === "error";
        return (
          <button key={k} disabled={wait} onClick={() => (retry ? prefetch(copy) : run(k))}
            className={cn("flex h-16 flex-col items-center justify-center gap-1 rounded-xl bg-brand-soft text-sm font-semibold text-brand transition active:scale-[0.97]", wait && "opacity-60")}>
            {wait ? <Loader2 size={22} className="animate-spin" /> : <Icon size={22} />}
            {wait ? "Preparing…" : retry ? "Retry" : label}
          </button>
        );
      })}
    </div>
  );
}
