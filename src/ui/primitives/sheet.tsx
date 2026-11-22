"use client";
import { useEffect, useState } from "react";
import { cn } from "../cn";

/** Bottom sheet for mobile forms. */
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode }) {
  // Children are only built once the sheet has been opened. Otherwise every closed sheet on a page would mount its
  // form, and an autoFocus field inside it would pop the phone keyboard open the moment you navigate.
  const [opened, setOpened] = useState(open);
  if (open && !opened) setOpened(true);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);

  return (
    <div className={cn("fixed inset-0 z-50", open ? "" : "pointer-events-none")} aria-hidden={!open} inert={!open}>
      <div className={cn("absolute inset-0 bg-black/40 transition-opacity", open ? "opacity-100" : "opacity-0")} onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={cn(
          "absolute inset-x-0 bottom-0 max-h-[92dvh] overflow-y-auto rounded-t-3xl bg-bg p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl duration-200",
          // Closed: slid away and hidden (after the slide) so its shadow can't show as a line above the tab bar.
          "transition-[transform,visibility]",
          open ? "visible translate-y-0" : "invisible translate-y-full",
        )}
      >
        <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-border" />
        <h2 className="mb-4 text-xl font-semibold">{title}</h2>
        {opened ? children : null}
      </div>
    </div>
  );
}
