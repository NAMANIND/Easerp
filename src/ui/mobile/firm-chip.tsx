"use client";
import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { AddFirmSheet, FirmSwitcherSheet } from "@/features/firms/mobile/firm-sheets";
import { useFirms } from "@/features/firms/hooks";
import { useMe } from "@/shared/use-me";
import { Badge } from "./list";

/**
 * The current firm's name. Tappable (with a chevron) when you belong to several firms or can add one;
 * a plain label when there is only one firm and nothing to switch to.
 */
export function FirmChip() {
  const { data: me } = useMe();
  const { data: firms } = useFirms();
  const [open, setOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  if (!me) return <div className="h-8" />;
  const multiple = me.orgs.length > 1;
  const canAdd = !!firms?.canManage && !!firms.cap.canAdd;
  const interactive = multiple || canAdd;
  const label = (
    <>
      <span className="truncate font-medium">{me.org.name}</span>
      {me.firm.isPrimary && multiple && <Badge tone="brand">Primary</Badge>}
      {interactive && <ChevronDown size={16} className="shrink-0 text-muted" />}
    </>
  );
  return (
    <>
      {interactive ? (
        <button onClick={() => setOpen(true)} aria-haspopup="dialog" className="app-chrome flex max-w-full items-center gap-2 rounded-full border border-border bg-bg py-1.5 pl-3.5 pr-3 text-sm transition active:bg-surface">{label}</button>
      ) : (
        <p className="flex max-w-full items-center gap-2 py-1.5 text-sm text-muted">{label}</p>
      )}
      <FirmSwitcherSheet open={open} onClose={() => setOpen(false)} onAdd={() => setAdding(true)} />
      <AddFirmSheet open={adding} onClose={() => setAdding(false)} />
    </>
  );
}
