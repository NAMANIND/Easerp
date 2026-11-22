import type { Prisma } from "@prisma/client";
import type { z } from "zod";
import { audit } from "../../audit";
import type { AdminCtx } from "../../auth/context";
import { db } from "../../db/client";
import { invalidState, notFound } from "../../http/errors";
import { pageArgs, paginate } from "../../http/pagination";
import { MAX_FIRMS } from "@/shared/firms";
import { countFirms } from "../firms/core";
import type { listClientsQuery, updateClientBody } from "./schemas";

const firmSelect = { select: { id: true, name: true, slug: true, status: true, isPrimary: true, plan: { select: { name: true } }, _count: { select: { memberships: true } } }, orderBy: [{ isPrimary: "desc" as const }, { createdAt: "asc" as const }] };

export async function listClients(query: z.infer<typeof listClientsQuery>) {
  const where: Prisma.ClientWhereInput = query.q ? { OR: [{ name: { contains: query.q, mode: "insensitive" } }, { firms: { some: { name: { contains: query.q, mode: "insensitive" } } } }] } : {};
  const rows = await db.client.findMany({ where, orderBy: { createdAt: "desc" }, include: { firms: firmSelect }, ...pageArgs(query) });
  return paginate(rows, query.limit);
}

export async function getClient(id: string) {
  const c = await db.client.findUnique({ where: { id }, include: { firms: firmSelect } });
  if (!c) throw notFound("Client");
  return c;
}

/** Rename a client or change how many firms it may have (1 to 3, never below the firms it already has). */
export async function updateClient(ctx: AdminCtx, id: string, input: z.infer<typeof updateClientBody>) {
  const before = await getClient(id);
  if (input.maxFirms !== undefined) {
    if (input.maxFirms < 1 || input.maxFirms > MAX_FIRMS) throw invalidState(`A client can have between 1 and ${MAX_FIRMS} firms`);
    const used = await countFirms(db, id);
    if (input.maxFirms < used) throw invalidState(`This client already has ${used} firms, so the limit cannot be below ${used}`);
  }
  const updated = await db.client.update({ where: { id }, data: input });
  await audit({ actorUserId: ctx.user.id, actorIsAdmin: true, action: "client.update", entityType: "client", entityId: id, before: { name: before.name, maxFirms: before.maxFirms }, after: input });
  return updated;
}
