import { createHash } from "node:crypto";
import { db } from "../../db/client";
import { hashPassword, verifyPassword } from "../../auth/password";
import { createSession } from "../../auth/session";
import { audit } from "../../audit";
import { AppError, forbidden, notFound } from "../../http/errors";

export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

const BAD_LOGIN = () => new AppError("UNAUTHENTICATED", "Wrong email/phone or password");

export async function adminLogin(email: string, password: string, meta: { ip?: string | null; userAgent?: string | null }) {
  const user = await db.user.findUnique({ where: { email: email.toLowerCase() }, include: { platformAdmin: true } });
  if (!user?.passwordHash || !user.active || !user.platformAdmin?.active) throw BAD_LOGIN();
  if (!(await verifyPassword(user.passwordHash, password))) throw BAD_LOGIN();
  await createSession({ kind: "ADMIN", userId: user.id, ...meta });
  await audit({ actorUserId: user.id, actorIsAdmin: true, action: "admin.login", entityType: "user", entityId: user.id });
  return { id: user.id, name: user.name, email: user.email };
}

export async function tenantLogin(identifier: string, password: string, meta: { ip?: string | null; userAgent?: string | null }) {
  const id = identifier.trim().toLowerCase();
  const user = await db.user.findFirst({
    where: { OR: [{ email: id }, { phone: identifier.trim() }] },
    include: { memberships: { where: { status: "ACTIVE", org: { status: "ACTIVE" } }, orderBy: { createdAt: "asc" } } },
  });
  if (!user?.passwordHash || !user.active) throw BAD_LOGIN();
  if (!(await verifyPassword(user.passwordHash, password))) throw BAD_LOGIN();
  const first = user.memberships[0];
  if (!first) throw forbidden("This account has no active organization");
  await createSession({ kind: "TENANT", userId: user.id, activeOrgId: first.orgId, ...meta });
  return { id: user.id, name: user.name, activeOrgId: first.orgId };
}

export async function acceptInvite(
  input: { token: string; name: string; password: string },
  meta: { ip?: string | null; userAgent?: string | null },
) {
  const invite = await db.invite.findUnique({ where: { token: hashToken(input.token) }, include: { org: true } });
  if (!invite || invite.acceptedAt || invite.expiresAt < new Date()) throw notFound("Invite");
  if (invite.org.status !== "ACTIVE") throw new AppError("ORG_SUSPENDED", "This account is suspended");

  const result = await db.$transaction(async (tx) => {
    let user = await tx.user.findFirst({
      where: { OR: [...(invite.email ? [{ email: invite.email }] : []), ...(invite.phone ? [{ phone: invite.phone }] : [])] },
    });
    if (!user) {
      user = await tx.user.create({
        data: {
          name: input.name,
          email: invite.email,
          phone: invite.phone,
          passwordHash: await hashPassword(input.password),
        },
      });
    } else if (!user.passwordHash) {
      user = await tx.user.update({ where: { id: user.id }, data: { passwordHash: await hashPassword(input.password) } });
    }
    await tx.membership.upsert({
      where: { orgId_userId: { orgId: invite.orgId, userId: user.id } },
      create: { orgId: invite.orgId, userId: user.id, roleId: invite.roleId, status: "ACTIVE" },
      update: { roleId: invite.roleId, status: "ACTIVE" },
    });
    await tx.invite.update({ where: { id: invite.id }, data: { acceptedAt: new Date() } });
    await audit({ orgId: invite.orgId, actorUserId: user.id, action: "invite.accept", entityType: "invite", entityId: invite.id }, tx);
    return user;
  });

  await createSession({ kind: "TENANT", userId: result.id, activeOrgId: invite.orgId, ...meta });
  return { id: result.id, name: result.name, activeOrgId: invite.orgId };
}
