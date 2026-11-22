"use client";
import { useState } from "react";
import { Copy } from "lucide-react";
import { DField, DInput, DSelect } from "@/ui/desktop/controls";
import { Modal } from "@/ui/desktop/page";
import { toast } from "@/ui/mobile/toast";
import { Button } from "@/ui/primitives/button";
import { contactBody, errMsg, useAddFirmMember, useClientPeople, useCreateFirm, useInviteToFirm, useRenameFirm, useSwitchFirm } from "../hooks";
import type { FirmRow, FirmTeam } from "../types";

export function AddFirmDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [name, setName] = useState("");
  const [created, setCreated] = useState<FirmRow | null>(null);
  const create = useCreateFirm();
  const switchTo = useSwitchFirm();
  const close = () => { setName(""); setCreated(null); onClose(); };
  return (
    <Modal open={open} onClose={close} title={created ? "Firm added" : "Add a firm"} width="max-w-md">
      {created ? (
        <div className="space-y-4">
          <p className="text-sm text-muted"><b className="text-ink">{created.name}</b> is ready. Its books are completely separate from your other firms. Open it to add its GSTIN and business details in Settings.</p>
          <div className="flex justify-end gap-2"><Button size="sm" variant="ghost" onClick={close}>Not now</Button><Button size="sm" onClick={() => switchTo(created.id).catch((e) => toast(errMsg(e), { tone: "error" }))}>Open it now</Button></div>
        </div>
      ) : (
        <div className="space-y-4">
          <DField label="Firm name" hint="Each firm has its own workers, customers, bills, funds and numbering. You become its Owner."><DInput value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Sharma Traders" autoFocus onKeyDown={(e) => e.key === "Enter" && name.trim().length >= 2 && create.mutate(name.trim(), { onSuccess: (f) => setCreated(f), onError: (er) => toast(errMsg(er), { tone: "error" }) })} /></DField>
          <div className="flex justify-end gap-2"><Button size="sm" variant="ghost" onClick={close}>Cancel</Button>
            <Button size="sm" disabled={name.trim().length < 2 || create.isPending} onClick={() => create.mutate(name.trim(), { onSuccess: (f) => { toast("Firm added"); setCreated(f); }, onError: (e) => toast(errMsg(e), { tone: "error" }) })}>{create.isPending ? "Adding…" : "Add firm"}</Button></div>
        </div>
      )}
    </Modal>
  );
}

export function RenameFirmDialog({ firm, onClose }: { firm: FirmRow | null; onClose: () => void }) {
  const [name, setName] = useState(firm?.name ?? "");
  const rename = useRenameFirm(firm?.id ?? "");
  return (
    <Modal open={!!firm} onClose={onClose} title="Rename firm" width="max-w-md">
      <div className="space-y-4">
        <DField label="Firm name"><DInput value={name} onChange={(e) => setName(e.target.value)} autoFocus /></DField>
        <div className="flex justify-end gap-2"><Button size="sm" variant="ghost" onClick={onClose}>Cancel</Button>
          <Button size="sm" disabled={name.trim().length < 2 || name.trim() === firm?.name || rename.isPending} onClick={() => rename.mutate(name.trim(), { onSuccess: () => { toast("Renamed"); onClose(); }, onError: (e) => toast(errMsg(e), { tone: "error" }) })}>Save</Button></div>
      </div>
    </Modal>
  );
}

/** Add a person who already works in another of your firms to this one. */
export function AddExistingDialog({ team, onClose }: { team: FirmTeam; onClose: () => void }) {
  const { data: people, isLoading } = useClientPeople();
  const add = useAddFirmMember(team.firm.id);
  const [userId, setUserId] = useState("");
  const [roleId, setRoleId] = useState("");
  const here = new Set(team.members.filter((m) => m.status === "ACTIVE").map((m) => m.user.id));
  const options = (people ?? []).filter((p) => !here.has(p.user.id));
  return (
    <Modal open onClose={onClose} title={`Add to ${team.firm.name}`} width="max-w-md">
      <div className="space-y-4">
        {isLoading ? <p className="text-sm text-muted">Loading…</p> : options.length === 0 ? <p className="rounded-lg bg-surface px-4 py-3 text-sm text-muted">Everyone from your other firms is already in this firm. Invite someone new instead.</p> : (
          <>
            <DField label="Person"><DSelect value={userId} onChange={(e) => setUserId(e.target.value)}><option value="">Choose a person…</option>{options.map((p) => <option key={p.user.id} value={p.user.id}>{p.user.name} · {p.firms.map((f) => `${f.name} (${f.role})`).join(", ")}</option>)}</DSelect></DField>
            <DField label={`Role in ${team.firm.name}`}><DSelect value={roleId} onChange={(e) => setRoleId(e.target.value)}><option value="">Choose a role…</option>{team.roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</DSelect></DField>
          </>
        )}
        <div className="flex justify-end gap-2"><Button size="sm" variant="ghost" onClick={onClose}>Cancel</Button>
          <Button size="sm" disabled={!userId || !roleId || add.isPending} onClick={() => add.mutate({ userId, roleId }, { onSuccess: () => { toast("Added to this firm"); onClose(); }, onError: (e) => toast(errMsg(e), { tone: "error" }) })}>Add to firm</Button></div>
      </div>
    </Modal>
  );
}

export function InviteToFirmDialog({ team, onClose }: { team: FirmTeam; onClose: () => void }) {
  const invite = useInviteToFirm(team.firm.id);
  const [contact, setContact] = useState("");
  const [roleId, setRoleId] = useState("");
  const [link, setLink] = useState<string | null>(null);
  const full = link ? `${window.location.origin}${link}` : "";
  return (
    <Modal open onClose={onClose} title={link ? "Invite ready" : `Invite to ${team.firm.name}`} width="max-w-md">
      {link ? (
        <div className="space-y-4">
          <p className="text-sm text-muted">Send this link to {contact}. It works once and expires in 7 days. <b className="text-ink">It is shown only now.</b></p>
          <div className="flex items-center gap-2"><input readOnly value={full} className="h-10 min-w-0 flex-1 rounded-lg border border-border bg-surface px-3 text-sm" onFocus={(e) => e.currentTarget.select()} />
            <Button size="sm" onClick={async () => { await navigator.clipboard.writeText(full); toast("Link copied"); }}><Copy size={15} />Copy</Button></div>
          <div className="flex justify-end"><Button size="sm" variant="outline" onClick={onClose}>Done</Button></div>
        </div>
      ) : (
        <div className="space-y-4">
          <DField label="Email or phone"><DInput value={contact} onChange={(e) => setContact(e.target.value)} autoFocus /></DField>
          <DField label="Role"><DSelect value={roleId} onChange={(e) => setRoleId(e.target.value)}><option value="">Choose a role…</option>{team.roles.filter((r) => r.name !== "Owner").map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</DSelect></DField>
          <div className="flex justify-end gap-2"><Button size="sm" variant="ghost" onClick={onClose}>Cancel</Button>
            <Button size="sm" disabled={contact.trim().length < 5 || !roleId || invite.isPending} onClick={() => invite.mutate({ ...contactBody(contact), roleId }, { onSuccess: (r) => setLink(r.url), onError: (e) => toast(errMsg(e), { tone: "error" }) })}>Create invite</Button></div>
        </div>
      )}
    </Modal>
  );
}
