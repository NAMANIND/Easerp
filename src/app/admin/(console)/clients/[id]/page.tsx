"use client";
import Link from "next/link";
import { use, useState } from "react";
import { ChevronLeft, Plus } from "lucide-react";
import { clientFull, clientLimit, firmsUsed, useClient, useClientMutation } from "@/features/admin/clients-hooks";
import { api, ApiError } from "@/shared/api-client";
import { MAX_FIRMS } from "@/shared/firms";
import { Button } from "@/ui/primitives/button";
import { DField, DInput, DSelect } from "@/ui/desktop/controls";
import { DataTable, PageHeader, Panel, StatusPill, relTime } from "@/ui/desktop/page";
import { PrimaryBadge, firmsText } from "@/ui/admin/firm-badge";
import { Skeleton } from "@/ui/mobile/list";
import { toast } from "@/ui/mobile/toast";
import { useRouter } from "next/navigation";

/** One client: rename it, set how many firms it may run (1 to 3), and see or add its firms. */
export default function ClientPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const { data: c, isLoading, error } = useClient(id);
  if (error instanceof ApiError) return <p className="py-20 text-center text-muted">{error.status === 404 ? "Client not found." : error.message}</p>;

  return (
    <>
      <Link href="/admin/clients" className="mb-4 inline-flex items-center gap-1 text-sm text-muted hover:text-ink"><ChevronLeft size={16} />Clients</Link>
      {isLoading || !c ? <Skeleton className="h-64 w-full" /> : (
        <>
          <PageHeader title={c.name} description={`${firmsText(firmsUsed(c), clientLimit(c))} · client since ${relTime(c.createdAt)}`}
            actions={<Link href={`/admin/orgs/new?clientId=${c.id}`} aria-disabled={clientFull(c)} className={clientFull(c) ? "pointer-events-none" : ""}><Button size="sm" disabled={clientFull(c)}><Plus size={16} />Add firm</Button></Link>} />
          {clientFull(c) && <p className="mb-6 rounded-lg bg-amber-50 px-4 py-3 text-sm text-warning">All {clientLimit(c)} firms are in use. Raise the limit below (up to {MAX_FIRMS}) or archive a firm to add another.</p>}
          <div className="grid gap-6 lg:grid-cols-3">
            <Panel title="Firms" className="lg:col-span-2">
              <DataTable rows={c.firms} onRowClick={(f) => router.push(`/admin/orgs/${f.id}`)} empty="This client has no firms."
                columns={[
                  { key: "name", header: "Firm", cell: (f) => <div className="flex items-center gap-2"><div><p className="font-medium">{f.name}</p><p className="text-xs text-muted">{f.slug}</p></div>{f.isPrimary && <PrimaryBadge />}</div> },
                  { key: "plan", header: "Plan", cell: (f) => f.plan?.name ?? <span className="text-muted">No plan</span> },
                  { key: "status", header: "Status", cell: (f) => <StatusPill status={f.status} /> },
                  { key: "people", header: "People", align: "right", cell: (f) => <span className="tabular-nums">{f._count.memberships}</span> },
                ]} />
            </Panel>
            <ClientSettings key={`${c.name}-${c.maxFirms}`} client={c} />
          </div>
        </>
      )}
    </>
  );
}

function ClientSettings({ client }: { client: { id: string; name: string; maxFirms: number; firms: { status: string }[] } }) {
  const [name, setName] = useState(client.name);
  const [max, setMax] = useState(String(clientLimit(client)));
  const [error, setError] = useState("");
  const used = firmsUsed(client);
  const m = useClientMutation((body: { name?: string; maxFirms?: number }) => api.patch(`/api/admin/clients/${client.id}`, body));
  const dirty = name.trim() !== client.name || Number(max) !== clientLimit(client);
  return (
    <Panel title="Client settings"><div className="space-y-4 p-5">
      <DField label="Client name" hint="Shown in lists. It does not change any firm's name."><DInput value={name} onChange={(e) => setName(e.target.value)} /></DField>
      <DField label="Firms allowed" error={error} hint={`Between 1 and ${MAX_FIRMS}. Currently ${used} in use.`}>
        <DSelect value={max} onChange={(e) => { setMax(e.target.value); setError(""); }}>
          {Array.from({ length: MAX_FIRMS }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n} firm{n === 1 ? "" : "s"}</option>)}
        </DSelect>
      </DField>
      <Button size="sm" disabled={!dirty || name.trim().length < 2 || m.isPending}
        onClick={() => { setError(""); m.mutate({ ...(name.trim() !== client.name ? { name: name.trim() } : {}), ...(Number(max) !== clientLimit(client) ? { maxFirms: Number(max) } : {}) }, {
          onSuccess: () => toast("Saved"),
          onError: (e) => { const msg = e instanceof ApiError ? e.message : "Could not save"; setError(msg); toast(msg, { tone: "error" }); },
        }); }}>{m.isPending ? "Saving…" : "Save"}</Button>
    </div></Panel>
  );
}
