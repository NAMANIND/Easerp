import type { z } from "zod";
import { audit } from "../../audit";
import type { TenantCtx } from "../../auth/context";
import { conflict, invalidState, notFound } from "../../http/errors";
import { actor } from "./helpers";
import type { createCategoryBody, listCategoriesQuery, updateCategoryBody } from "./schemas";

export async function listCategories(ctx: TenantCtx, q: z.infer<typeof listCategoriesQuery>) {
  const rows = await ctx.db.category.findMany({
    where: q.active ? { active: q.active === "true" } : {},
    orderBy: [{ position: "asc" }, { name: "asc" }],
  });
  if (q.sort !== "usage") return rows;
  // "ordered by what the business uses": most-used first, ties keep the normal order
  const usage = await ctx.db.moneyTxn.groupBy({ by: ["categoryId"], where: { voidedAt: null, categoryId: { not: null } }, _count: { _all: true } });
  const used = new Map(usage.map((u) => [u.categoryId, u._count._all]));
  return rows.map((c) => ({ ...c, uses: used.get(c.id) ?? 0 })).sort((a, b) => b.uses - a.uses);
}

async function assertParent(ctx: TenantCtx, parentId: string | null | undefined, selfId?: string) {
  if (!parentId) return;
  if (parentId === selfId) throw invalidState("A category cannot be its own parent");
  if (!(await ctx.db.category.findFirst({ where: { id: parentId } }))) throw notFound("Parent category");
}

export async function createCategory(ctx: TenantCtx, input: z.infer<typeof createCategoryBody>) {
  if (await ctx.db.category.findFirst({ where: { name: input.name } })) throw conflict("A category with that name exists");
  await assertParent(ctx, input.parentId);
  const category = await ctx.db.category.create({ data: { name: input.name, parentId: input.parentId ?? null, position: input.position ?? 50 } as never });
  await audit({ orgId: ctx.orgId, ...actor(ctx), action: "category.create", entityType: "category", entityId: category.id, after: input });
  return category;
}

/** System categories (e.g. "Payroll") are used by modules and cannot be renamed, moved or hidden. */
export async function updateCategory(ctx: TenantCtx, id: string, input: z.infer<typeof updateCategoryBody>) {
  const before = await ctx.db.category.findFirst({ where: { id } });
  if (!before) throw notFound("Category");
  if (before.isSystem && (input.name !== undefined || input.parentId !== undefined || input.active === false)) {
    throw invalidState("System categories cannot be renamed, moved or hidden");
  }
  if (input.name && input.name !== before.name && (await ctx.db.category.findFirst({ where: { name: input.name } }))) {
    throw conflict("A category with that name exists");
  }
  await assertParent(ctx, input.parentId, id);
  const updated = await ctx.db.category.update({ where: { id }, data: input });
  await audit({ orgId: ctx.orgId, ...actor(ctx), action: "category.update", entityType: "category", entityId: id, before: { name: before.name, active: before.active }, after: input });
  return updated;
}
