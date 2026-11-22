"use client";
import { useState } from "react";
import { Lock, Plus } from "lucide-react";
import { useLinkTypes, useMoneyMutation } from "@/features/money/hooks";
import type { LinkType } from "@/features/money/types";
import { api, ApiError } from "@/shared/api-client";
import { useMe } from "@/shared/use-me";
import { AppBar } from "@/ui/mobile/app-bar";
import { Badge, EmptyState, ListSkeleton, Row, Section } from "@/ui/mobile/list";
import { toast } from "@/ui/mobile/toast";
import { Button } from "@/ui/primitives/button";
import { Field, Input } from "@/ui/primitives/input";
import { Sheet } from "@/ui/primitives/sheet";

/**
 * The kinds of link you can make between two entries ("Paid from", "Refund of"…). A type that
 * "tracks amount" stops a fund from being spent beyond what it holds.
 */
export default function LinkTypesSettings() {
  const { data, isLoading } = useLinkTypes();
  const { can } = useMe();
  const [editing, setEditing] = useState<LinkType | "new" | null>(null);
  const owner = can("settings:edit");
  return (
    <>
      <AppBar back title="Link types" action={owner && <button aria-label="Add link type" onClick={() => setEditing("new")} className="grid size-11 place-items-center rounded-full text-brand active:bg-surface"><Plus size={26} /></button>} />
      <main className="space-y-4 pb-8">
        {!owner && <p className="mx-4 rounded-xl bg-surface px-4 py-3 text-sm text-muted">Only the business owner can change link types.</p>}
        {isLoading ? <ListSkeleton rows={3} /> : !data?.length ? <EmptyState title="No link types" /> : (
          <Section>
            {data.map((t) => (
              <Row key={t.id} onClick={owner && !t.isSystem ? () => setEditing(t) : undefined} chevron={false}
                leading={t.isSystem ? <Lock size={18} className="text-muted" /> : undefined}
                title={<span className={t.active ? "" : "text-muted"}>{t.name}</span>}
                subtitle={t.isSystem ? "Built in" : undefined}
                trailing={<span className="flex gap-1">{t.tracksAmount && <Badge tone="brand">Tracks amount</Badge>}{!t.active && <Badge>Hidden</Badge>}</span>} />
            ))}
          </Section>
        )}
      </main>
      {editing && <LinkTypeSheet key={editing === "new" ? "new" : editing.id} type={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
    </>
  );
}

function LinkTypeSheet({ type, onClose }: { type: LinkType | null; onClose: () => void }) {
  const [name, setName] = useState(type?.name ?? "");
  const [tracks, setTracks] = useState(type?.tracksAmount ?? false);
  const [active, setActive] = useState(type?.active ?? true);
  const m = useMoneyMutation(() => (type ? api.patch(`/api/v1/link-types/${type.id}`, { name: name.trim(), tracksAmount: tracks, active }) : api.post("/api/v1/link-types", { name: name.trim(), tracksAmount: tracks })));
  return (
    <Sheet open onClose={onClose} title={type ? "Edit link type" : "Add link type"}>
      <div className="space-y-5">
        <Field label="Name"><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Advance against" autoFocus /></Field>
        <label className="flex items-center justify-between rounded-xl border border-border px-4 py-3">
          <span><span className="block font-medium">Tracks amount</span><span className="block text-xs text-muted">Links of this type carry an amount, so a fund can never be spent beyond what it holds.</span></span>
          <input type="checkbox" checked={tracks} onChange={(e) => setTracks(e.target.checked)} className="size-5 accent-[var(--color-brand)]" />
        </label>
        {type && (
          <label className="flex items-center justify-between rounded-xl border border-border px-4 py-3">
            <span className="font-medium">Show in lists</span>
            <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} className="size-5 accent-[var(--color-brand)]" />
          </label>
        )}
        <Button full size="lg" disabled={!name.trim() || m.isPending}
          onClick={() => m.mutate(undefined as never, { onSuccess: () => { toast("Saved"); onClose(); }, onError: (e) => toast(e instanceof ApiError ? e.message : "Could not save", { tone: "error" }) })}>Save</Button>
      </div>
    </Sheet>
  );
}
