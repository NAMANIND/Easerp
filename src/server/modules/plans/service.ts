import type { z } from "zod";
import { db } from "../../db/client";
import { audit } from "../../audit";
import type { AdminCtx } from "../../auth/context";
import { conflict, notFound } from "../../http/errors";
import type { createPlanBody, updatePlanBody } from "./schemas";

export const listPlans = () => db.plan.findMany({ orderBy: { name: "asc" }, include: { _count: { select: { orgs: true } } } });

export async function createPlan(ctx: AdminCtx, input: z.infer<typeof createPlanBody>) {
  if (await db.plan.findUnique({ where: { code: input.code } })) throw conflict(`Plan code "${input.code}" exists`);
  const plan = await db.plan.create({ data: input });
  await audit({ actorUserId: ctx.user.id, actorIsAdmin: true, action: "plan.create", entityType: "plan", entityId: plan.id, after: input });
  return plan;
}

export async function updatePlan(ctx: AdminCtx, id: string, input: z.infer<typeof updatePlanBody>) {
  if (!(await db.plan.findUnique({ where: { id } }))) throw notFound("Plan");
  const plan = await db.plan.update({ where: { id }, data: input });
  await audit({ actorUserId: ctx.user.id, actorIsAdmin: true, action: "plan.update", entityType: "plan", entityId: id, after: input });
  return plan;
}
