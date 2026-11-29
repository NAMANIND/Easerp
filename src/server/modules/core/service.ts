import { randomBytes } from "node:crypto";
import type { z } from "zod";
import { audit } from "../../audit";
import type { TenantCtx } from "../../auth/context";
import { hashPassword } from "../../auth/password";
import { db } from "../../db/client";
import { AppError, conflict, forbidden, invalidState, notFound } from "../../http/errors";
import { pageArgs, paginate } from "../../http/pagination";
import { normEmail, normPhone } from "@/shared/identity";
import { hashToken } from "../auth/service";
import { assertNotAlreadyInvited, identityMatch } from "./invites";
import { normalizeSettingsPatch } from "./settings.normalize";
import type { OrgSettingsPatch } from "./settings.schemas";
import type { createInviteBody, createRoleBody, createSiteBody, listSitesQuery, updateMemberBody, updateRoleBody, updateSiteBody } from "./schemas";

// ── who am I ────────────────────────────────────────────────────────────────
export async function getMe(ctx: TenantCtx) {
  const [org, memberships] = await Promise.all([
    db.organization.findUniqueOrThrow({ where: { id: ctx.orgId }, select: { id: true, name: true, slug: true } }),
    db.membership.findMany({ where: { userId: ctx.user.id, status: "ACTIVE", org: { status: "ACTIVE" } }, include: { org: { select: { id: true, name: true, isPrimary: true, clientId: true } } } }),
  ]);
  return {
    user: { id: ctx.user.id, name: ctx.user.name, email: ctx.user.email, phone: ctx.user.phone },
    org,
    /** Every firm this person can switch into (across clients, if they belong to several). */
    orgs: memberships.map((m) => ({ id: m.org.id, name: m.org.name, isPrimary: m.org.isPrimary, clientId: m.org.clientId })),
    firm: { id: ctx.orgId, isPrimary: ctx.isPrimary, clientId: ctx.clientId, roleName: ctx.roleName },
    permissions: [...ctx.permissions].filter((p) => ctx.can(p)),
    modules: [...ctx.modules],
    readOnly: ctx.readOnly,
    impersonating: ctx.actingAdminId !== null,
  };
}

export async function switchOrg(ctx: TenantCtx, orgId: string) {
  const m = await db.membership.findUnique({ where: { orgId_userId: { orgId, userId: ctx.user.id } } });
  if (!m || m.status !== "ACTIVE") throw notFound("Organization");
  await db.session.update({ where: { id: ctx.session.id }, data: { activeOrgId: orgId } });
  return { activeOrgId: orgId };
}

// ── settings ────────────────────────────────────────────────────────────────
export const getSettings = (ctx: TenantCtx) => ctx.db.orgSettings.findFirstOrThrow({});

export async function updateSettings(ctx: TenantCtx, raw: OrgSettingsPatch) {
  const patch = normalizeSettingsPatch(raw);
  const updated = await ctx.db.orgSettings.update({ where: { orgId: ctx.orgId }, data: patch });
  await audit({ orgId: ctx.orgId, actorUserId: ctx.user.id, actorIsAdmin: ctx.actingAdminId !== null, action: "settings.update", entityType: "org_settings", entityId: ctx.orgId, after: patch });
  return updated;
}

// ── sites ───────────────────────────────────────────────────────────────────
export async function listSites(ctx: TenantCtx, q: z.infer<typeof listSitesQuery>) {
  const rows = await ctx.db.site.findMany({
    where: q.active ? { active: q.active === "true" } : {},
    orderBy: { name: "asc" },
    ...pageArgs(q),
  });
  return paginate(rows, q.limit);
}

export async function createSite(ctx: TenantCtx, input: z.infer<typeof createSiteBody>) {
  const plan = await db.organization.findUnique({ where: { id: ctx.orgId }, select: { plan: { select: { maxSites: true } } } });
  const max = plan?.plan?.maxSites;
  if (max && (await ctx.db.site.count({ where: { active: true } })) >= max) throw invalidState(`Your plan allows ${max} sites`);
  if (await ctx.db.site.findFirst({ where: { name: input.name } })) throw conflict("A site with that name exists");
  const site = await ctx.db.site.create({ data: input as never });
  await audit({ orgId: ctx.orgId, actorUserId: ctx.user.id, actorIsAdmin: ctx.actingAdminId !== null, action: "site.create", entityType: "site", entityId: site.id, after: input });
  return site;
}

export async function updateSite(ctx: TenantCtx, id: string, input: z.infer<typeof updateSiteBody>) {
  if (!(await ctx.db.site.findFirst({ where: { id } }))) throw notFound("Site");
  const site = await ctx.db.site.update({ where: { id }, data: input });
  await audit({ orgId: ctx.orgId, actorUserId: ctx.user.id, actorIsAdmin: ctx.actingAdminId !== null, action: "site.update", entityType: "site", entityId: id, after: input });
  return site;
}

// ── roles ───────────────────────────────────────────────────────────────────
export const listRoles = (ctx: TenantCtx) =>
  ctx.db.role.findMany({ orderBy: { name: "asc" }, include: { _count: { select: { memberships: true } } } });

export async function createRole(ctx: TenantCtx, input: z.infer<typeof createRoleBody>) {
  if (await ctx.db.role.findFirst({ where: { name: input.name } })) throw conflict("A role with that name exists");
  const role = await ctx.db.role.create({ data: input as never });
  await audit({ orgId: ctx.orgId, actorUserId: ctx.user.id, actorIsAdmin: ctx.actingAdminId !== null, action: "role.create", entityType: "role", entityId: role.id, after: input });
  return role;
}

export async function updateRole(ctx: TenantCtx, id: string, input: z.infer<typeof updateRoleBody>) {
  const role = await ctx.db.role.findFirst({ where: { id } });
  if (!role) throw notFound("Role");
  if (role.isSystem && role.name === "Owner") throw invalidState("The Owner role cannot be changed");
  const updated = await ctx.db.role.update({ where: { id }, data: input });
  await audit({ orgId: ctx.orgId, actorUserId: ctx.user.id, actorIsAdmin: ctx.actingAdminId !== null, action: "role.update", entityType: "role", entityId: id, before: { permissions: role.permissions }, after: input });
  return updated;
}

// ── members & invites ───────────────────────────────────────────────────────
export async function listMembers(ctx: TenantCtx) {
  const [members, invites] = await Promise.all([
    ctx.db.membership.findMany({
      orderBy: { createdAt: "asc" },
      include: { user: { select: { id: true, name: true, email: true, phone: true } }, role: { select: { id: true, name: true } }, siteScope: { select: { siteId: true } } },
    }),
    ctx.db.invite.findMany({ where: { acceptedAt: null, expiresAt: { gt: new Date() } }, select: { id: true, email: true, phone: true, expiresAt: true, role: { select: { name: true } } } }),
  ]);
  // Anyone who also belongs to another business cannot have their password reset by an owner here (the UI hides the button).
  const others = await db.membership.findMany({ where: { userId: { in: members.map((m) => m.userId) }, orgId: { not: ctx.orgId } }, select: { userId: true } });
  const elsewhere = new Set(others.map((o) => o.userId));
  return { members: members.map((m) => ({ ...m, inOtherBusiness: elsewhere.has(m.userId) })), pendingInvites: invites };
}

export async function updateMember(ctx: TenantCtx, id: string, input: z.infer<typeof updateMemberBody>) {
  const m = await ctx.db.membership.findFirst({ where: { id }, include: { role: true } });
  if (!m) throw notFound("Member");
  if (m.userId === ctx.user.id && (input.status === "DISABLED" || input.roleId)) throw invalidState("You cannot change your own role or disable yourself");
  if (input.roleId) {
    const role = await ctx.db.role.findFirst({ where: { id: input.roleId } });
    if (!role) throw notFound("Role");
    // Owners are made on purpose, from Settings → Firms or by Easerp support, not by a role dropdown.
    if (role.name === "Owner" && m.role.name !== "Owner") throw invalidState("The Owner role is given from Settings → Firms or by Easerp support");
  }
  if (input.customAccess !== undefined || input.customPermissions) {
    if (m.userId === ctx.user.id) throw invalidState("You cannot change your own access");
    if (m.role.name === "Owner") throw invalidState("An Owner always has every permission");
    if (input.customAccess === false) {
      input = { ...input, customPermissions: [] }; // back to the role's template
    } else {
      const chosen = [...new Set(input.customPermissions ?? [])];
      if (chosen.length === 0) throw new AppError("VALIDATION", "Pick at least one permission", { customPermissions: "Pick at least one" });
      // Nobody can hand out access they do not have themselves (keeping what the person already has is fine).
      const had = new Set(m.customAccess ? m.customPermissions : m.role.permissions);
      if (chosen.some((p) => !had.has(p) && !ctx.permissions.has(p))) throw forbidden("You can only give access you have yourself");
      input = { ...input, customAccess: true, customPermissions: chosen };
    }
  } else if (input.roleId && input.roleId !== m.roleId) {
    // A new role is a new template: it replaces any custom set.
    input = { ...input, customAccess: false, customPermissions: [] };
  }
  const { siteIds, ...rest } = input;
  await db.$transaction(async (tx) => {
    if (Object.keys(rest).length) await tx.membership.update({ where: { id }, data: rest });
    if (siteIds) {
      const valid = await tx.site.count({ where: { orgId: ctx.orgId, id: { in: siteIds } } });
      if (valid !== siteIds.length) throw notFound("Site");
      await tx.membershipSite.deleteMany({ where: { membershipId: id } });
      await tx.membershipSite.createMany({ data: siteIds.map((siteId) => ({ membershipId: id, siteId })) });
    }
    await audit({ orgId: ctx.orgId, actorUserId: ctx.user.id, actorIsAdmin: ctx.actingAdminId !== null, action: "member.update", entityType: "membership", entityId: id, before: { customAccess: m.customAccess, customPermissions: m.customPermissions, roleId: m.roleId, status: m.status }, after: input }, tx);
  });
  if (input.status === "DISABLED") await db.session.deleteMany({ where: { kind: "TENANT", userId: m.userId, activeOrgId: ctx.orgId } });
  return ctx.db.membership.findFirstOrThrow({ where: { id } });
}

export async function createInvite(ctx: TenantCtx, input: z.infer<typeof createInviteBody>) {
  if (!(await ctx.db.role.findFirst({ where: { id: input.roleId } }))) throw notFound("Role");
  const org = await db.organization.findUniqueOrThrow({ where: { id: ctx.orgId }, select: { plan: { select: { maxUsers: true } } } });
  const max = org.plan?.maxUsers;
  if (max) {
    const used = (await ctx.db.membership.count({ where: { status: { not: "DISABLED" } } })) + (await ctx.db.invite.count({ where: { acceptedAt: null, expiresAt: { gt: new Date() } } }));
    if (used >= max) throw invalidState(`Your plan allows ${max} users`);
  }
  const email = normEmail(input.email);
  const phone = normPhone(input.phone);
  await assertNotAlreadyInvited(ctx.orgId, { email, phone });
  // One person, one login, one password. If this email or phone already has a login, no password is set here: they get an
  // invite link and join with the password they already have.
  const found = await db.user.findFirst({ where: { OR: identityMatch(email, phone) }, select: { id: true } });
  if (input.password && !found) {
    // A new person: create their login now (no link).
    const user = (await db.user.create({ data: { name: input.name!.trim(), email, phone, passwordHash: await hashPassword(input.password) } }));
    await ctx.db.membership.create({ data: { userId: user.id, roleId: input.roleId, status: "ACTIVE" } as never });
    await audit({ orgId: ctx.orgId, actorUserId: ctx.user.id, actorIsAdmin: ctx.actingAdminId !== null, action: "member.create", entityType: "user", entityId: user.id, after: { email, phone, roleId: input.roleId, loginCreated: !found } });
    return { created: true as const, existing: false, url: null, token: null, expiresInDays: 0 };
  }
  const raw = randomBytes(24).toString("base64url");
  await ctx.db.invite.create({
    data: { email, phone, roleId: input.roleId, token: hashToken(raw), expiresAt: new Date(Date.now() + 7 * 86_400_000), invitedById: ctx.user.id } as never,
  });
  await audit({ orgId: ctx.orgId, actorUserId: ctx.user.id, actorIsAdmin: ctx.actingAdminId !== null, action: "invite.create", entityType: "invite", after: { email: input.email, phone: input.phone, roleId: input.roleId } });
  return { created: false as const, existing: !!found, token: raw, url: `/accept-invite?token=${raw}`, expiresInDays: 7 };
}

/** Delete an invite that has not been used yet; its link stops working at once. */
export async function revokeInvite(ctx: TenantCtx, id: string) {
  const inv = await ctx.db.invite.findFirst({ where: { id, acceptedAt: null } });
  if (!inv) throw notFound("Invite");
  await ctx.db.invite.delete({ where: { id } });
  await audit({ orgId: ctx.orgId, actorUserId: ctx.user.id, actorIsAdmin: ctx.actingAdminId !== null, action: "invite.delete", entityType: "invite", entityId: id, before: { email: inv.email, phone: inv.phone } });
  return { ok: true as const };
}

/**
 * Set a new password for a person on your team who forgot theirs, and sign them out everywhere.
 * One login works in every business, so this is only allowed when this is the person's ONLY business: otherwise an owner
 * here could take over their access to someone else's business. Those people reset it through Easerp support.
 */
export async function resetMemberPassword(ctx: TenantCtx, membershipId: string, password: string) {
  const m = await ctx.db.membership.findFirst({ where: { id: membershipId }, include: { user: { select: { id: true, name: true, platformAdmin: { select: { id: true } } } } } });
  if (!m) throw notFound("Member");
  if (m.userId === ctx.user.id) throw invalidState("Use Change password for your own login");
  if (m.user.platformAdmin) throw forbidden("That login belongs to Easerp staff");
  const elsewhere = await db.membership.count({ where: { userId: m.userId, orgId: { not: ctx.orgId } } });
  if (elsewhere > 0) throw forbidden(`${m.user.name} also belongs to another business, so only they or Easerp support can change their password`);
  await db.user.update({ where: { id: m.userId }, data: { passwordHash: await hashPassword(password) } });
  await db.session.deleteMany({ where: { userId: m.userId } });
  await audit({ orgId: ctx.orgId, actorUserId: ctx.user.id, actorIsAdmin: ctx.actingAdminId !== null, action: "member.password_reset", entityType: "user", entityId: m.userId });
  return { ok: true as const };
}

// ── numbering ───────────────────────────────────────────────────────────────
export const listNumbering = (ctx: TenantCtx) => ctx.db.numberSeries.findMany({ orderBy: { key: "asc" } });

export async function updateNumbering(ctx: TenantCtx, input: { key: "BILL" | "PAYSLIP"; prefix?: string; next?: number; padding?: number; resetYearly?: boolean }) {
  const { key, ...data } = input;
  const row = await ctx.db.numberSeries.findFirst({ where: { key } });
  if (!row) throw notFound("Numbering series");
  const updated = await ctx.db.numberSeries.update({ where: { id: row.id }, data });
  await audit({ orgId: ctx.orgId, actorUserId: ctx.user.id, actorIsAdmin: ctx.actingAdminId !== null, action: "numbering.update", entityType: "number_series", entityId: row.id, before: { prefix: row.prefix, next: row.next }, after: data });
  return updated;
}
