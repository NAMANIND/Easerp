"use client";
import { useEffect, useState } from "react";
import { ExternalLink, FileText, X } from "lucide-react";
import { cn } from "@/ui/cn";
import { attachmentUrl } from "./upload";

/** Full-screen view of one image. Escape or a tap on the dark area closes it. */
function Lightbox({ id, alt, onClose }: { id: string; alt: string; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div role="dialog" aria-modal="true" aria-label={alt} className="fixed inset-0 z-[70] grid place-items-center bg-black/80 p-4" onClick={onClose}>
      <button aria-label="Close" onClick={onClose} className="absolute right-4 top-4 grid size-10 place-items-center rounded-full bg-white/15 text-white"><X size={22} /></button>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={attachmentUrl(id)} alt={alt} className="max-h-full max-w-full rounded-lg object-contain" onClick={(e) => e.stopPropagation()} />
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
