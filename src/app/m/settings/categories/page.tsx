"use client";
import { useState } from "react";
import { Lock, Plus } from "lucide-react";
import { useAllCategories, useMoneyMutation } from "@/features/money/hooks";
import type { Category } from "@/features/money/types";
import { api, ApiError } from "@/shared/api-client";
import { useMe } from "@/shared/use-me";
import { AppBar } from "@/ui/mobile/app-bar";
import { Badge, EmptyState, ListSkeleton, Row, Section } from "@/ui/mobile/list";
import { toast } from "@/ui/mobile/toast";
import { Button } from "@/ui/primitives/button";
import { Field, Input } from "@/ui/primitives/input";
import { Sheet } from "@/ui/primitives/sheet";

/** What you spend on. Hidden categories vanish from the New entry form but keep their history. */
export default function CategoriesSettings() {
  const { data, isLoading } = useAllCategories();
  const { can } = useMe();
  const [editing, setEditing] = useState<Category | "new" | null>(null);
  const owner = can("settings:edit");
  return (
    <>
      <AppBar back title="Categories" action={owner && <button aria-label="Add category" onClick={() => setEditing("new")} className="grid size-11 place-items-center rounded-full text-brand active:bg-surface"><Plus size={26} /></button>} />
      <main className="space-y-4 pb-8">
        {!owner && <p className="mx-4 rounded-xl bg-surface px-4 py-3 text-sm text-muted">Only the business owner can change categories.</p>}
        {isLoading ? <ListSkeleton /> : !data?.length ? <EmptyState title="No categories" /> : (
          <Section>
            {data.map((c) => (
              <Row key={c.id} onClick={owner && !c.isSystem ? () => setEditing(c) : undefined} chevron={false}
                leading={c.isSystem ? <Lock size={18} className="text-muted" /> : undefined}
                title={<span className={c.active === false ? "text-muted" : ""}>{c.name}</span>}
                subtitle={c.isSystem ? "Used by Payroll. Cannot be changed." : undefined}
                trailing={c.active === false ? <Badge>Hidden</Badge> : undefined} />
            ))}
          </Section>
        )}
      </main>
      {editing && <CategorySheet key={editing === "new" ? "new" : editing.id} category={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
    </>
  );
}

function CategorySheet({ category, onClose }: { category: Category | null; onClose: () => void }) {
  const [name, setName] = useState(category?.name ?? "");
  const m = useMoneyMutation((patch: { name?: string; active?: boolean }) => (category ? api.patch(`/api/v1/categories/${category.id}`, patch) : api.post("/api/v1/categories", { name: name.trim() })));
  const done = { onSuccess: () => { toast("Saved"); onClose(); }, onError: (e: unknown) => toast(e instanceof ApiError ? e.message : "Could not save", { tone: "error" }) };
  return (
    <Sheet open onClose={onClose} title={category ? "Edit category" : "Add category"}>
      <div className="space-y-5">
        <Field label="Name"><Input value={name} onChange={(e) => setName(e.target.value)} autoFocus /></Field>
        <Button full size="lg" disabled={!name.trim() || m.isPending} onClick={() => m.mutate({ name: name.trim() }, done)}>Save</Button>
        {category && (
          <Button full variant="outline" disabled={m.isPending} onClick={() => m.mutate({ active: category.active === false }, done)}>
            {category.active === false ? "Show again" : "Hide this category"}
          </Button>
        )}
      </div>
    </Sheet>
  );
}
