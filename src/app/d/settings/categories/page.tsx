"use client";
import { useState } from "react";
import { Lock, Plus } from "lucide-react";
import { useAllCategories, useMoneyMutation } from "@/features/money/hooks";
import type { Category } from "@/features/money/types";
import { OwnerNotice, api, errText } from "@/features/settings/desktop/kit";
import { useMe } from "@/shared/use-me";
import { DField, DInput } from "@/ui/desktop/controls";
import { DataTable, Modal, PageHeader, Panel } from "@/ui/desktop/page";
import { toast } from "@/ui/mobile/toast";
import { Button } from "@/ui/primitives/button";

export default function CategoriesSettings() {
  const { data, isLoading } = useAllCategories();
  const { can } = useMe();
  const owner = can("settings:edit");
  const [editing, setEditing] = useState<Category | "new" | null>(null);
  return (
    <>
      <PageHeader title="Categories" description="What you spend on. Hidden categories vanish from New entry but keep their history." actions={owner && <Button size="sm" onClick={() => setEditing("new")}><Plus size={16} />Add category</Button>} />
      {!owner && <OwnerNotice what="categories" />}
      <Panel>
        <DataTable rows={data} loading={isLoading} empty="No categories." onRowClick={owner ? (r) => !r.isSystem && setEditing(r) : undefined}
          columns={[
            { key: "n", header: "Category", cell: (c) => <span className="flex items-center gap-2">{c.isSystem && <Lock size={14} className="text-muted" />}<span className={c.active === false ? "text-muted" : "font-medium"}>{c.name}</span></span> },
            { key: "t", header: "Kind", cell: (c) => (c.isSystem ? <span className="text-muted">Used by Payroll. Locked.</span> : "Yours") },
            { key: "s", header: "Status", cell: (c) => (c.active === false ? <span className="text-muted">Hidden</span> : "Active") },
          ]} />
      </Panel>
      {editing && <CategoryDialog key={editing === "new" ? "new" : editing.id} category={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
    </>
  );
}

function CategoryDialog({ category, onClose }: { category: Category | null; onClose: () => void }) {
  const [name, setName] = useState(category?.name ?? "");
  const m = useMoneyMutation((patch: { name?: string; active?: boolean }) => (category ? api.patch(`/api/v1/categories/${category.id}`, patch) : api.post("/api/v1/categories", { name: name.trim() })));
  const done = { onSuccess: () => { toast("Saved"); onClose(); }, onError: (e: unknown) => toast(errText(e), { tone: "error" }) };
  return (
    <Modal open onClose={onClose} title={category ? "Edit category" : "Add category"} width="max-w-md">
      <DField label="Name"><DInput value={name} onChange={(e) => setName(e.target.value)} autoFocus /></DField>
      <div className="mt-6 flex items-center justify-between gap-2">
        {category ? <Button size="sm" variant="outline" disabled={m.isPending} onClick={() => m.mutate({ active: category.active === false }, done)}>{category.active === false ? "Show again" : "Hide category"}</Button> : <span />}
        <span className="flex gap-2"><Button size="sm" variant="ghost" onClick={onClose}>Cancel</Button><Button size="sm" disabled={!name.trim() || m.isPending} onClick={() => m.mutate({ name: name.trim() }, done)}>Save</Button></span>
      </div>
    </Modal>
  );
}
