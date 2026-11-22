import { createHash } from "node:crypto";
import { db } from "../../db/client";
import { hashPassword, verifyPassword } from "../../auth/password";
import { createSession } from "../../auth/session";
import { audit } from "../../audit";
import type { TenantCtx } from "../../auth/context";
import { limiterKey, loginLimiter } from "../../http/rate-limit";
import { AppError, forbidden, notFound } from "../../http/errors";
import { verifySecondFactor } from "../platform-admins/mfa.service";

export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

const BAD_LOGIN = () => new AppError("UNAUTHENTICATED", "Wrong email/phone or password");

export async function adminLogin(email: string, password: string, code: string | undefined, meta: { ip?: string | null; userAgent?: string | null }) {
  const key = limiterKey("admin", email, meta.ip);
  loginLimiter.assertAllowed(key); // 5 failures (wrong password OR wrong code) per email+IP per 15 minutes
  const user = await db.user.findUnique({ where: { email: email.toLowerCase() }, include: { platformAdmin: true } });
  if (!user?.passwordHash || !user.active || !user.platformAdmin?.active || !(await verifyPassword(user.passwordHash, password))) {
    loginLimiter.recordFailure(key);
    throw BAD_LOGIN();
  }

  // Second step: only asked after the password is right, so a wrong password reveals nothing about two-step status.
  const admin = user.platformAdmin;
  if (admin.mfaEnabled) {
    if (!code?.trim()) throw new AppError("MFA_REQUIRED", "Enter the 6-digit code from your authenticator app");
    if (!(await verifySecondFactor(admin, code))) {
      loginLimiter.recordFailure(key);
      throw new AppError("MFA_INVALID", "That code is not right");
    }
  }
  loginLimiter.reset(key);

  await createSession({ kind: "ADMIN", userId: user.id, ...meta });
  await audit({ actorUserId: user.id, actorIsAdmin: true, action: "admin.login", entityType: "user", entityId: user.id, after: { mfa: admin.mfaEnabled } });
  return { id: user.id, name: user.name, email: user.email };
}

export async function tenantLogin(identifier: string, password: string, meta: { ip?: string | null; userAgent?: string | null }) {
  const id = identifier.trim().toLowerCase();
  const key = limiterKey("login", id, meta.ip);
  loginLimiter.assertAllowed(key);
  const user = await db.user.findFirst({
    where: { OR: [{ email: id }, { phone: identifier.trim() }] },
    include: { memberships: { where: { status: "ACTIVE", org: { status: "ACTIVE" } }, orderBy: { createdAt: "asc" } } },
  });
  if (!user?.passwordHash || !user.active || !(await verifyPassword(user.passwordHash, password))) {
    loginLimiter.recordFailure(key);
    throw BAD_LOGIN();
  }
  loginLimiter.reset(key);
  const first = user.memberships[0];
  if (!first) throw forbidden("This account has no active organization");
  await createSession({ kind: "TENANT", userId: user.id, activeOrgId: first.orgId, ...meta });
  return { id: user.id, name: user.name, activeOrgId: first.orgId };
}

export async function acceptInvite(
  input: { token: string; name: string; password: string },
  meta: { ip?: string | null; userAgent?: string | null },
) {
  // Tokens differ on every guess, so limit by IP alone.
  const key = limiterKey("invite", "any", meta.ip);
  loginLimiter.assertAllowed(key);
  const invite = await db.invite.findUnique({ where: { token: hashToken(input.token) }, include: { org: true } });
  if (!invite || invite.acceptedAt || invite.expiresAt < new Date()) {
    loginLimiter.recordFailure(key);
    throw notFound("Invite");
  }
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

// ── password and sessions ───────────────────────────────────────────────────
/** Change the signed-in user's password. Verifies the current one and signs out every OTHER session. */
export async function changePassword(ctx: TenantCtx, input: { currentPassword: string; newPassword: string }, meta: { ip?: string | null }) {
  // A platform admin viewing a client must never change their own staff password from inside that session.
  if (ctx.actingAdminId) throw forbidden("Not available while viewing as support");
  const key = limiterKey("password", ctx.user.id, meta.ip);
  loginLimiter.assertAllowed(key);

  const user = await db.user.findUnique({ where: { id: ctx.user.id } });
  if (!user?.passwordHash || !(await verifyPassword(user.passwordHash, input.currentPassword))) {
    loginLimiter.recordFailure(key);
    throw new AppError("VALIDATION", "The current password is wrong", { currentPassword: "Wrong password" });
  }
  if (input.currentPassword === input.newPassword) {
    throw new AppError("VALIDATION", "Choose a password you have not used just now", { newPassword: "Must be different from the current password" });
  }
  loginLimiter.reset(key);

  await db.user.update({ where: { id: user.id }, data: { passwordHash: await hashPassword(input.newPassword) } });
  const { count } = await db.session.deleteMany({ where: { userId: user.id, id: { not: ctx.session.id } } });
  await audit({ orgId: ctx.orgId, actorUserId: user.id, action: "auth.password_change", entityType: "user", entityId: user.id, after: { otherSessionsSignedOut: count } });
  return { signedOutElsewhere: count };
}

/** Sign out every other device. The current session stays. */
export async function signOutOtherSessions(ctx: TenantCtx) {
  const { count } = await db.session.deleteMany({ where: { userId: ctx.user.id, id: { not: ctx.session.id } } });
  await audit({ orgId: ctx.orgId, actorUserId: ctx.user.id, actorIsAdmin: ctx.actingAdminId !== null, action: "auth.sign_out_others", entityType: "user", entityId: ctx.user.id, after: { count } });
  return { signedOutElsewhere: count };
}
