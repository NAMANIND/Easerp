"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "@/ui/mobile/toast";

/**
 * The bill PDF, fetched ahead of time so Share can hand over the real file. Browsers only open the share sheet shortly
 * after a tap, so when the PDF is still being made `share()` waits for it (showing `waiting` and a seconds counter) and
 * then shares. If the browser no longer treats that as a tap, the PDF is now ready and the next tap shares at once.
 */
export function useBillPdf(billId: string, number: string, copy: string) {
  const cache = useRef(new Map<string, Blob>());
  const inflight = useRef(new Map<string, Promise<Blob>>());
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [waiting, setWaiting] = useState(false);
  const [seconds, setSeconds] = useState(0);

  const load = useCallback((c: string): Promise<Blob> => {
    const hit = cache.current.get(c);
    if (hit) { setState("ready"); return Promise.resolve(hit); }
    const running = inflight.current.get(c);
    if (running) return running;
    setState("loading");
    const p = fetch(`/api/v1/bills/${billId}/pdf?copy=${c}`, { signal: AbortSignal.timeout(60_000) })
      .then((r) => { if (!r.ok) throw new Error("pdf"); return r.blob(); })
      .then((b) => { cache.current.set(c, b); setState("ready"); return b; })
      .catch((e) => { setState("error"); throw e; })
      .finally(() => inflight.current.delete(c));
    inflight.current.set(c, p);
    return p;
  }, [billId]);

  useEffect(() => { load(copy).catch(() => undefined); }, [copy, load]);
  useEffect(() => {
    if (!waiting) return;
    const t = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [waiting]);

  /** Share the PDF file itself. Returns false when this device cannot share files (the caller then falls back). */
  const share = useCallback(async (): Promise<boolean> => {
    setSeconds(0);
    setWaiting(true);
    try {
      const b = await load(copy);
      const file = new File([b], `${number}.pdf`, { type: "application/pdf" });
      if (!navigator.canShare?.({ files: [file] })) return false;
      try {
        await navigator.share({ files: [file], title: `Bill ${number}` });
      } catch (e) {
        const name = (e as Error)?.name;
        if (name === "NotAllowedError") toast("The PDF is ready. Tap Share again to send it.");
        else if (name !== "AbortError") throw e;
      }
      return true;
    } catch {
      toast("Could not prepare the PDF. Tap Share to try again.", { tone: "error" });
      return true; // handled: do not fall back to downloading
    } finally {
      setWaiting(false);
    }
  }, [copy, load, number]);

  return { state, waiting, seconds, share, load };
}
