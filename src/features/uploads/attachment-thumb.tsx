"use client";
import { useEffect, useState } from "react";
import { ExternalLink, FileText, X } from "lucide-react";
import { cn } from "@/ui/cn";
import { attachmentUrl } from "./upload";

/**
 * Full-screen view of one image. The picture is always fitted inside the visible window (never larger than it, whatever
 * the photo's size), centred, with the whole image visible. Escape, the X, or a tap on the dark area closes it.
 */
function Lightbox({ id, alt, onClose }: { id: string; alt: string; onClose: () => void }) {
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden"; // the page behind must not scroll while the picture is open
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = prev; };
  }, [onClose]);
  return (
    <div role="dialog" aria-modal="true" aria-label={alt} className="fixed inset-0 z-[70] flex items-center justify-center overflow-hidden bg-black/85 p-4 sm:p-8" onClick={onClose}>
      <div className="absolute right-3 top-3 flex gap-2 sm:right-5 sm:top-5" onClick={(e) => e.stopPropagation()}>
        <a href={attachmentUrl(id)} target="_blank" rel="noreferrer" aria-label="Open in a new tab" className="grid size-10 place-items-center rounded-full bg-white/15 text-white transition hover:bg-white/25"><ExternalLink size={20} /></a>
        <button aria-label="Close" onClick={onClose} className="grid size-10 place-items-center rounded-full bg-white/15 text-white transition hover:bg-white/25"><X size={22} /></button>
      </div>
      {!loaded && <div className="absolute inset-0 grid place-items-center"><span className="size-8 animate-spin rounded-full border-2 border-white/30 border-t-white" /></div>}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img ref={(el) => { if (el?.complete && el.naturalWidth > 0) setLoaded(true); }} src={attachmentUrl(id)} alt={alt} onLoad={() => setLoaded(true)} onClick={(e) => e.stopPropagation()}
        className={cn("block h-auto w-auto max-h-[calc(100dvh-2rem)] max-w-[calc(100vw-2rem)] rounded-lg object-contain shadow-2xl transition-opacity sm:max-h-[calc(100dvh-4rem)] sm:max-w-[calc(100vw-4rem)]", loaded ? "opacity-100" : "opacity-0")} />
    </div>
  );
}

/**
 * A stored file shown as a small picture. Tapping it opens the full image. A PDF or Word file (which the browser cannot show as
 * a picture) falls back to a "Open file" tile that opens the file in a new tab.
 */
export function AttachmentThumb({ id, alt = "Attached photo", className }: { id: string; alt?: string; className?: string }) {
  const [open, setOpen] = useState(false);
  const [notImage, setNotImage] = useState(false);

  if (notImage) {
    return (
      <a href={attachmentUrl(id)} target="_blank" rel="noreferrer" className={cn("flex items-center gap-2 rounded-lg border border-border bg-surface px-3 py-2 text-sm font-medium text-brand", className)}>
        <FileText size={18} />Open file<ExternalLink size={14} className="text-muted" />
      </a>
    );
  }
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label={`${alt}, tap to enlarge`} className={cn("block overflow-hidden rounded-lg border border-border bg-surface", className)}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={attachmentUrl(id)} alt={alt} onError={() => setNotImage(true)} className="size-full object-cover" />
      </button>
      {open && <Lightbox id={id} alt={alt} onClose={() => setOpen(false)} />}
    </>
  );
}
