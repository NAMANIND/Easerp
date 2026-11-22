import type { Prisma } from "@prisma/client";
import type { z } from "zod";
import { db } from "../../db/client";
import { pageArgs, paginate } from "../../http/pagination";
import type { listAuditQuery } from "./schemas";

export async function listAudit(query: z.infer<typeof listAuditQuery>) {
  const where: Prisma.AuditLogWhereInput = {
    ...(query.orgId && { orgId: query.orgId }),
    ...(query.action && { action: { startsWith: query.action } }),
    ...(query.entityType && { entityType: query.entityType }),
  };
  const rows = await db.auditLog.findMany({
    where,
    orderBy: { createdAt: "desc" },
    include: { org: { select: { id: true, name: true, slug: true } } },
    ...pageArgs(query),
  });
  const page = paginate(rows, query.limit);
  // actorUserId is a soft reference, so look the names up in one query.
  const ids = [...new Set(page.items.map((r) => r.actorUserId).filter((x): x is string => !!x))];
  const users = ids.length ? await db.user.findMany({ where: { id: { in: ids } }, select: { id: true, name: true, email: true } }) : [];
  const byId = new Map(users.map((u) => [u.id, u]));
  return { ...page, items: page.items.map((r) => ({ ...r, actor: r.actorUserId ? byId.get(r.actorUserId) ?? null : null })) };
}

export async function platformStats() {
  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  const [byStatus, newThisMonth, users, byPlan] = await Promise.all([
    db.organization.groupBy({ by: ["status"], _count: true }),
    db.organization.count({ where: { createdAt: { gte: monthStart } } }),
    db.user.count(),
    db.organization.groupBy({ by: ["planId"], _count: true }),
  ]);
  const count = (s: string) => byStatus.find((r) => r.status === s)?._count ?? 0;
  return {
    orgs: { active: count("ACTIVE"), suspended: count("SUSPENDED"), archived: count("ARCHIVED"), newThisMonth },
    users,
    planMix: byPlan.map((r) => ({ planId: r.planId, orgs: r._count })),
  };
}
