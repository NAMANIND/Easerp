import type { Prisma } from "@prisma/client";
import type { z } from "zod";
import { audit } from "../../audit";
import type { TenantCtx } from "../../auth/context";
import { conflict, notFound } from "../../http/errors";
import { pageArgs, paginate } from "../../http/pagination";
import type { createCatalogBody, listCatalogQuery, updateCatalogBody } from "./schemas";

export async function listCatalog(ctx: TenantCtx, q: z.infer<typeof listCatalogQuery>) {
  const where: Prisma.CatalogItemWhereInput = {
    ...(q.active ? { active: q.active === "true" } : {}),
    ...(q.q ? { name: { contains: q.q, mode: "insensitive" } } : {}),
  };
  const rows = await ctx.db.catalogItem.findMany({ where, orderBy: [{ name: "asc" }, { id: "asc" }], ...pageArgs(q) });
  return paginate(rows, q.limit);
}

export async function createCatalogItem(ctx: TenantCtx, input: z.infer<typeof createCatalogBody>) {
  if (await ctx.db.catalogItem.findFirst({ where: { name: input.name } })) throw conflict("An item with that name exists");
  const item = await ctx.db.catalogItem.create({ data: input as never });
  await audit({ orgId: ctx.orgId, actorUserId: ctx.user.id, actorIsAdmin: ctx.actingAdminId !== null, action: "catalog.create", entityType: "catalog_item", entityId: item.id, after: input });
  return item;
}

export async function updateCatalogItem(ctx: TenantCtx, id: string, input: z.infer<typeof updateCatalogBody>) {
  if (!(await ctx.db.catalogItem.findFirst({ where: { id } }))) throw notFound("Item");
  if (input.name && (await ctx.db.catalogItem.findFirst({ where: { name: input.name, id: { not: id } } }))) throw conflict("An item with that name exists");
  const item = await ctx.db.catalogItem.update({ where: { id }, data: input as never });
  await audit({ orgId: ctx.orgId, actorUserId: ctx.user.id, actorIsAdmin: ctx.actingAdminId !== null, action: "catalog.update", entityType: "catalog_item", entityId: id, after: input });
  return item;
}
