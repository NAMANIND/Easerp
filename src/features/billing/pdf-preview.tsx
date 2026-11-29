"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/ui/cn";

type PdfJs = typeof import("pdfjs-dist/legacy/build/pdf.mjs");
let pdfjs: Promise<PdfJs> | null = null;
/** The PDF engine is large, so it loads only when a bill preview is first opened. */
function loadPdfJs() {
  pdfjs ??= import("pdfjs-dist/legacy/build/pdf.mjs").then((m) => {
    m.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/legacy/build/pdf.worker.min.mjs", import.meta.url).toString();
    return m;
  });
  return pdfjs;
}

/**
 * Shows the real bill PDF on the page: the exact file that prints, downloads and shares. A saved bill is fetched with
 * `url`; a bill still being written passes `body` and is rendered by the server from it (after a short pause in typing),
 * so the preview can never drift from the PDF. Pages are drawn to canvases, which works the same on iPhone, Android and
 * desktop (an <iframe> would show only the first page on iOS). While a new version loads, the old one stays visible.
 */
export function PdfPreview({ url, body, debounceMs = 600, className }: { url: string; body?: unknown; debounceMs?: number; className?: string }) {
  const host = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [updating, setUpdating] = useState(false);
  const [retry, setRetry] = useState(0);
  const drawn = useRef(false);
  const key = body === undefined ? "" : JSON.stringify(body);

  const draw = useCallback(async (blob: Blob, signal: AbortSignal) => {
    const el = host.current;
    if (!el) return;
    const lib = await loadPdfJs();
    const doc = await lib.getDocument({ data: new Uint8Array(await blob.arrayBuffer()) }).promise;
    try {
      const width = el.clientWidth || 360;
      const dpr = Math.min(window.devicePixelRatio || 1, 3);
      const frag = document.createDocumentFragment();
      for (let n = 1; n <= doc.numPages; n++) {
        if (signal.aborted) return;
        const page = await doc.getPage(n);
        const base = page.getViewport({ scale: 1 });
        const view = page.getViewport({ scale: (width / base.width) * dpr });
        const canvas = document.createElement("canvas");
        canvas.width = Math.floor(view.width); canvas.height = Math.floor(view.height);
        canvas.style.cssText = "width:100%;height:auto;display:block;background:#fff;border:1px solid rgba(0,0,0,.12);border-radius:4px;box-shadow:0 1px 2px rgba(0,0,0,.06)";
        await page.render({ canvasContext: canvas.getContext("2d")!, viewport: view }).promise;
        frag.appendChild(canvas);
      }
      if (signal.aborted) return;
      el.replaceChildren(frag);
    } finally {
      void doc.destroy();
    }
  }, []);

  useEffect(() => {
    const ctl = new AbortController();
    const run = async () => {
      if (drawn.current) setUpdating(true); else setState("loading");
      try {
        const res = await fetch(url, {
          method: key ? "POST" : "GET", credentials: "same-origin", signal: ctl.signal,
          ...(key ? { headers: { "content-type": "application/json" }, body: key } : {}),
        });
        if (!res.ok) throw new Error(String(res.status));
        await draw(await res.blob(), ctl.signal);
        if (ctl.signal.aborted) return;
        drawn.current = true; setState("ready");
      } catch (e) {
        if (ctl.signal.aborted || (e as Error)?.name === "AbortError") return;
        if (!drawn.current) setState("error");
      } finally {
        if (!ctl.signal.aborted) setUpdating(false);
      }
    };
    const t = setTimeout(run, key ? debounceMs : 0);
    return () => { clearTimeout(t); ctl.abort(); };
  }, [url, key, debounceMs, draw, retry]);

  return (
    <div className={cn("relative", className)}>
      <div ref={host} className="space-y-3" aria-label="Bill preview" />
      {state === "loading" && <div className="aspect-[1/1.414] w-full animate-pulse rounded border border-border bg-surface" aria-label="Preparing the bill" />}
      {state === "error" && (
        <div className="rounded-lg border border-border bg-surface p-5 text-center text-sm">
          <p className="font-medium">Could not prepare the preview.</p>
          <p className="mt-1 text-muted">Check the customer, items and rates, then try again.</p>
          <button onClick={() => setRetry((n) => n + 1)} className="mt-3 font-semibold text-brand">Try again</button>
        </div>
      )}
      {updating && <span className="pointer-events-none absolute right-2 top-2 inline-flex items-center gap-1 rounded-full bg-ink/80 px-2.5 py-1 text-xs font-medium text-white"><Loader2 size={12} className="animate-spin" />Updating…</span>}
    </div>
  );
}
