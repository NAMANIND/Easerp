import type { z } from "zod";
import { db } from "../../db/client";
import { audit } from "../../audit";
import type { AdminCtx } from "../../auth/context";
import { hashPassword } from "../../auth/password";
import { conflict, invalidState, notFound } from "../../http/errors";
import type { createAdminBody } from "./schemas";

export const listAdmins = () =>
  db.platformAdmin.findMany({
    orderBy: { createdAt: "asc" },
    select: { id: true, active: true, mfaEnabled: true, createdAt: true, user: { select: { id: true, name: true, email: true } } },
  });

export async function createAdmin(ctx: AdminCtx, input: z.infer<typeof createAdminBody>) {
  const email = input.email.toLowerCase();
  if (await db.user.findUnique({ where: { email } })) throw conflict("A user with that email already exists");
  const admin = await db.platformAdmin.create({
    data: { user: { create: { name: input.name, email, passwordHash: await hashPassword(input.password) } } },
    select: { id: true, active: true, user: { select: { id: true, name: true, email: true } } },
  });
  await audit({ actorUserId: ctx.user.id, actorIsAdmin: true, action: "admin.create", entityType: "platform_admin", entityId: admin.id, after: { email } });
  return admin;
}

export async function setAdminActive(ctx: AdminCtx, id: string, active: boolean) {
  const target = await db.platformAdmin.findUnique({ where: { id } });
  if (!target) throw notFound("Platform admin");
  if (target.id === ctx.adminId && !active) throw invalidState("You cannot deactivate yourself");
  const updated = await db.platformAdmin.update({ where: { id }, data: { active }, select: { id: true, active: true } });
  if (!active) await db.session.deleteMany({ where: { userId: target.userId, kind: "ADMIN" } });
  await audit({ actorUserId: ctx.user.id, actorIsAdmin: true, action: active ? "admin.activate" : "admin.deactivate", entityType: "platform_admin", entityId: id });
  return updated;
}

/** Set another staff member's password. They are signed out everywhere. You cannot use this on yourself. */
export async function setAdminPassword(ctx: AdminCtx, id: string, password: string) {
  const target = await db.platformAdmin.findUnique({ where: { id } });
  if (!target) throw notFound("Platform admin");
  if (target.id === ctx.adminId) throw invalidState("You cannot reset your own password here");
  await db.user.update({ where: { id: target.userId }, data: { passwordHash: await hashPassword(password) } });
  await db.session.deleteMany({ where: { userId: target.userId, kind: "ADMIN" } });
  await audit({ actorUserId: ctx.user.id, actorIsAdmin: true, action: "admin.password_reset", entityType: "platform_admin", entityId: id });
  return { id, signedOut: true };
}
