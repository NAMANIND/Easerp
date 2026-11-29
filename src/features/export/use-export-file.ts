"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { saveBlob } from "@/shared/csv";
import { toast } from "@/ui/mobile/toast";

/**
 * A server-made file (a report PDF) fetched ahead of time, so Share can hand the real file to the phone's share sheet.
 * Browsers only allow the sheet shortly after a tap: if the file is still being made, `share()` waits (`waiting`, `seconds`),
 * and if the browser then refuses, the file is ready and the next tap shares at once. Devices that cannot share files download it.
 */
export function useExportFile(url: string, filename: string, mime: string, title: string) {
  const cache = useRef(new Map<string, Blob>());
  const inflight = useRef(new Map<string, Promise<Blob>>());
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [waiting, setWaiting] = useState(false);
  const [seconds, setSeconds] = useState(0);

  const load = useCallback((u: string): Promise<Blob> => {
    const hit = cache.current.get(u);
    if (hit) { setState("ready"); return Promise.resolve(hit); }
    const running = inflight.current.get(u);
    if (running) return running;
    setState("loading");
    const p = fetch(u, { signal: AbortSignal.timeout(60_000) })
      .then((r) => { if (!r.ok) throw new Error("file"); return r.blob(); })
      .then((b) => { cache.current.set(u, b); setState("ready"); return b; })
      .catch((e) => { setState("error"); throw e; })
      .finally(() => inflight.current.delete(u));
    inflight.current.set(u, p);
    return p;
  }, []);

  useEffect(() => { load(url).catch(() => undefined); }, [url, load]);
  useEffect(() => {
    if (!waiting) return;
    const t = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [waiting]);

  const share = useCallback(async () => {
    setSeconds(0);
    setWaiting(true);
    try {
      const b = await load(url);
      const file = new File([b], filename, { type: mime });
      if (!navigator.canShare?.({ files: [file] })) { saveBlob(filename, b); toast("Saved. Attach it to your message."); return; }
      try { await navigator.share({ files: [file], title }); }
      catch (e) {
        const name = (e as Error)?.name;
        if (name === "NotAllowedError") toast("Your file is ready. Tap Share again to send it.");
        else if (name !== "AbortError") throw e;
      }
    } catch { toast("Could not prepare the file. Tap to try again.", { tone: "error" }); }
    finally { setWaiting(false); }
  }, [filename, load, mime, title, url]);

  const download = useCallback(async () => {
    try { saveBlob(filename, await load(url)); }
    catch { toast("Could not prepare the file. Tap to try again.", { tone: "error" }); }
  }, [filename, load, url]);

  return { state, waiting, seconds, share, download };
}
