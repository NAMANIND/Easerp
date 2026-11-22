"use client";
import Link from "next/link";
import { useState } from "react";
import { Check, Plus, Settings2 } from "lucide-react";
import { useMe } from "@/shared/use-me";
import { Badge } from "@/ui/mobile/list";
import { toast } from "@/ui/mobile/toast";
import { cn } from "@/ui/cn";
import { Button } from "@/ui/primitives/button";
import { Field, Input } from "@/ui/primitives/input";
import { Sheet } from "@/ui/primitives/sheet";
import { errMsg, useCreateFirm, useFirms, useRenameFirm, useSwitchFirm } from "../hooks";
import type { FirmRow } from "../types";

/** Ask for the firm's name, create it, then offer to open it. The creator becomes its Owner. */
export function AddFirmSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [name, setName] = useState("");
  const [created, setCreated] = useState<FirmRow | null>(null);
  const create = useCreateFirm();
  const open_ = useSwitchFirm();
  const close = () => { setName(""); setCreated(null); onClose(); };
  return (
    <Sheet open={open} onClose={close} title={created ? "Firm added" : "Add a firm"}>
      {created ? (
        <div className="space-y-5">
          <p className="text-sm text-muted"><b className="text-ink">{created.name}</b> is ready. Its books are completely separate from your other firms. Open it to add its GSTIN and business details in Settings.</p>
          <Button full size="lg" onClick={() => open_(created.id).catch((e) => toast(errMsg(e), { tone: "error" }))}>Open it now</Button>
          <button className="w-full py-2 text-sm font-semibold text-muted" onClick={close}>Not now</button>
        </div>
      ) : (
        <div className="space-y-5">
          <Field label="Firm name"><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Sharma Traders" autoFocus /></Field>
          <p className="text-sm text-muted">Each firm has its own workers, customers, bills, funds and numbering. You become its Owner and can add its team afterwards.</p>
          <Button full size="lg" disabled={name.trim().length < 2 || create.isPending}
            onClick={() => create.mutate(name.trim(), { onSuccess: (f) => { toast("Firm added"); setCreated(f); }, onError: (e) => toast(errMsg(e), { tone: "error" }) })}>
            {create.isPending ? "Adding…" : "Add firm"}
          </Button>
        </div>
      )}
    </Sheet>
  );
}

export function RenameFirmSheet({ firm, onClose }: { firm: FirmRow | null; onClose: () => void }) {
  const [name, setName] = useState(firm?.name ?? "");
  const rename = useRenameFirm(firm?.id ?? "");
  return (
    <Sheet open={!!firm} onClose={onClose} title="Rename firm">
      <div className="space-y-5">
        <Field label="Firm name"><Input value={name} onChange={(e) => setName(e.target.value)} autoFocus /></Field>
        <Button full size="lg" disabled={name.trim().length < 2 || name.trim() === firm?.name || rename.isPending}
          onClick={() => rename.mutate(name.trim(), { onSuccess: () => { toast("Renamed"); onClose(); }, onError: (e) => toast(errMsg(e), { tone: "error" }) })}>Save</Button>
      </div>
    </Sheet>
  );
}

/** Pick a firm to work in. The client admin can also add a firm or open the Firms page from here. */
export function FirmSwitcherSheet({ open, onClose, onAdd }: { open: boolean; onClose: () => void; onAdd: () => void }) {
  const { data: me } = useMe();
  const { data: firms } = useFirms();
  const switchTo = useSwitchFirm();
  const cap = firms?.cap;
  return (
    <Sheet open={open} onClose={onClose} title="Your firms">
      <div className="space-y-4">
        <ul className="divide-y divide-border overflow-hidden rounded-card border border-border">
          {me?.orgs.map((f) => {
            const current = f.id === me.org.id;
            return (
              <li key={f.id}>
                <button onClick={() => (current ? onClose() : switchTo(f.id).catch((e) => toast(errMsg(e), { tone: "error" })))} className="flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left transition active:bg-surface">
                  <span className={cn("grid size-11 shrink-0 place-items-center rounded-full text-sm font-semibold", current ? "bg-brand text-brand-ink" : "bg-brand-soft text-brand")}>{f.name.slice(0, 1).toUpperCase()}</span>
                  <span className="min-w-0 flex-1"><span className="block truncate font-medium">{f.name}</span><span className="block text-xs text-muted">{current ? "Working here now" : "Tap to switch"}</span></span>
                  {f.isPrimary && <Badge tone="brand">Primary</Badge>}
                  {current && <Check size={20} className="text-brand" />}
                </button>
              </li>
            );
          })}
        </ul>
        {firms?.canManage && cap && (
          <div className="space-y-2">
            <Button full variant="soft" disabled={!cap.canAdd} onClick={() => { onClose(); onAdd(); }}><Plus size={18} />Add a firm</Button>
            {!cap.canAdd && <p className="text-center text-xs text-muted">You have all {cap.max} firms.</p>}
            <Link href="/settings/firms" onClick={onClose} className="flex h-11 items-center justify-center gap-2 text-sm font-semibold text-brand"><Settings2 size={16} />Manage firms and teams</Link>
          </div>
        )}
      </div>
    </Sheet>
  );
}
