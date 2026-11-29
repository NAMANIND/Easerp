import { normEmail, normPhone } from "@/shared/identity";
import { identityMatch } from "../core/invites";
import { randomBytes } from "node:crypto";
import type { ModuleKey, Prisma } from "@prisma/client";
import type { z } from "zod";
import { db } from "../../db/client";
import { audit } from "../../audit";
import type { AdminCtx } from "../../auth/context";
import { hashPassword } from "../../auth/password";
import { createSession } from "../../auth/session";
import { conflict, forbidden, invalidState, notFound } from "../../http/errors";
import { pageArgs, paginate } from "../../http/pagination";
import { ALL_MODULES } from "../core/org-defaults";
import { assertRoomForFirm, createFirmRow, primaryDefaults } from "../firms/core";
import { hashToken } from "../auth/service";
import type { createOrgBody, listOrgsQuery, updateOrgBody } from "./schemas";
import { normalizeSettingsPatch } from "../core/settings.normalize";
import type { OrgSettingsPatch } from "../core/settings.schemas";

const INVITE_DAYS = 7;

const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);

export async function listOrgs(query: z.infer<typeof listOrgsQuery>) {
  const where: Prisma.OrganizationWhereInput = {
    // Archived organizations are hidden unless asked for.
    status: query.status ?? { not: "ARCHIVED" },
    ...(query.planId && { planId: query.planId }),
    ...(query.q && { OR: [{ name: { contains: query.q, mode: "insensitive" } }, { slug: { contains: query.q, mode: "insensitive" } }] }),
  };
  const rows = await db.organization.findMany({
    where,
    orderBy: { createdAt: "desc" },
    include: { plan: { select: { id: true, name: true, code: true } }, client: { select: { id: true, name: true, maxFirms: true, firms: { select: { status: true } } } }, _count: { select: { memberships: true, sites: true } } },
    ...pageArgs(query),
  });
  return paginate(rows, query.limit);
}

export async function getOrg(id: string) {
  const org = await db.organization.findUnique({
    where: { id },
    include: {
      plan: true,
      modules: true,
      settings: true,
      client: { include: { firms: { select: { id: true, name: true, slug: true, status: true, isPrimary: true }, orderBy: [{ isPrimary: "desc" as const }, { createdAt: "asc" as const }] } } },
      _count: { select: { memberships: true, sites: true, workers: true, customers: true } },
    },
  });
  if (!org) throw notFound("Organization");
  return org;
}

export async function createOrg(ctx: AdminCtx, input: z.infer<typeof createOrgBody>) {
  const slug = input.slug ?? slugify(input.name);
  if (slug.length < 2) throw invalidState("Could not make a slug from that name; pass one");
  if (await db.organization.findUnique({ where: { slug } })) throw conflict(`The slug "${slug}" is taken`);

  const plan = input.planId ? await db.plan.findUnique({ where: { id: input.planId } }) : null;
  if (input.planId && !plan) throw notFound("Plan");

  const profile = input.profile ? normalizeSettingsPatch(input.profile) : undefined; // validates GSTIN, fills state and PAN
  const rawToken = randomBytes(24).toString("base64url");
  // One person, one login: if the owner already has one, no password is set here; they get an invite link instead.
  const ownerFound = input.owner.password ? await db.user.findFirst({ where: { OR: identityMatch(normEmail(input.owner.email), normPhone(input.owner.phone)) }, select: { id: true } }) : null;
  const createLogin = !!input.owner.password && !ownerFound;

  const org = await db.$transaction(async (tx) => {
    // Either a new client (this becomes its primary firm) or one more firm for an existing client (up to the cap).
    let clientId = input.clientId;
    let isPrimary = false;
    let planId = plan?.id ?? null;
    let modules: ModuleKey[] = input.modules ?? (plan?.modules.length ? plan.modules : ALL_MODULES);
    if (clientId) {
      await assertRoomForFirm(tx, clientId);
      const base = await primaryDefaults(tx, clientId);
      planId = plan?.id ?? base.planId;
      modules = input.modules ?? (plan?.modules.length ? plan.modules : base.modules);
    } else {
      clientId = (await tx.client.create({ data: { name: input.name } })).id;
      isPrimary = true;
    }

    const { org: created, ownerRoleId } = await createFirmRow(tx, { clientId, name: input.name, slug, isPrimary, planId, modules, profile: profile as Prisma.OrgSettingsUncheckedCreateInput | undefined });
    if (createLogin) {
      // A new person: create the owner's login now.
      const email = normEmail(input.owner.email);
      const phone = normPhone(input.owner.phone);
      const user = await tx.user.create({ data: { name: input.owner.name, email, phone, passwordHash: await hashPassword(input.owner.password!) } });
      await tx.membership.create({ data: { orgId: created.id, userId: user.id, roleId: ownerRoleId, status: "ACTIVE" } });
    } else {
      await tx.invite.create({
        data: {
          orgId: created.id,
          email: normEmail(input.owner.email),
          phone: normPhone(input.owner.phone),
          roleId: ownerRoleId,
          token: hashToken(rawToken),
          expiresAt: new Date(Date.now() + INVITE_DAYS * 86_400_000),
          invitedById: ctx.user.id,
        },
      });
    }
    await audit({ orgId: created.id, actorUserId: ctx.user.id, actorIsAdmin: true, action: isPrimary ? "org.create" : "firm.create", entityType: "organization", entityId: created.id, after: { name: created.name, slug, modules, clientId, owner: { name: input.owner.name, email: input.owner.email, phone: input.owner.phone, loginCreated: !!input.owner.password } } }, tx);
    return created;
  });

  // Login created here: nothing to share but the sign-in. Otherwise the raw invite token is shown ONCE.
  if (createLogin) return { ...org, ownerInvite: null, ownerLogin: { existing: false } };
  return { ...org, ownerLogin: null, ownerInvite: { token: rawToken, url: `/accept-invite?token=${rawToken}`, expiresInDays: INVITE_DAYS, existing: !!ownerFound } };
}

export async function updateOrg(ctx: AdminCtx, id: string, input: z.infer<typeof updateOrgBody>) {
  const before = await getOrg(id);
  if (input.planId) {
    if (!(await db.plan.findUnique({ where: { id: input.planId } }))) throw notFound("Plan");
  }
  const updated = await db.organization.update({ where: { id }, data: input });
  await audit({ orgId: id, actorUserId: ctx.user.id, actorIsAdmin: true, action: "org.update", entityType: "organization", entityId: id, before: { name: before.name, planId: before.planId }, after: input });
  return updated;
}

export async function updateOrgSettings(ctx: AdminCtx, id: string, raw: OrgSettingsPatch) {
  await getOrg(id);
  const patch = normalizeSettingsPatch(raw);
  const updated = await db.orgSettings.update({ where: { orgId: id }, data: patch });
  await audit({ orgId: id, actorUserId: ctx.user.id, actorIsAdmin: true, action: "org.settings.update", entityType: "org_settings", entityId: id, after: patch });
  return updated;
}

export async function setOrgStatus(ctx: AdminCtx, id: string, status: "ACTIVE" | "SUSPENDED" | "ARCHIVED", reason: string, action?: string) {
  const org = await getOrg(id);
  if (org.status === status) throw invalidState(`Organization is already ${status.toLowerCase()}`);
  const updated = await db.organization.update({
    where: { id },
    data: { status, suspendedAt: status === "ACTIVE" ? null : new Date(), suspendReason: status === "ACTIVE" ? null : reason },
  });
  if (status !== "ACTIVE") await db.session.deleteMany({ where: { kind: "TENANT", activeOrgId: id } });
  await audit({ orgId: id, actorUserId: ctx.user.id, actorIsAdmin: true, action: action ?? `org.${status === "ACTIVE" ? "reactivate" : status.toLowerCase()}`, entityType: "organization", entityId: id, before: { status: org.status }, after: { status }, reason });
  return updated;
}

export async function setOrgModules(ctx: AdminCtx, id: string, modules: ModuleKey[]) {
  await getOrg(id);
  await db.$transaction(
    ALL_MODULES.map((module) =>
      db.orgModule.upsert({
        where: { orgId_module: { orgId: id, module } },
        create: { orgId: id, module, enabled: modules.includes(module) },
        update: { enabled: modules.includes(module) },
      }),
    ),
  );
  await audit({ orgId: id, actorUserId: ctx.user.id, actorIsAdmin: true, action: "org.modules.update", entityType: "organization", entityId: id, after: { modules } });
  return db.orgModule.findMany({ where: { orgId: id } });
}

export async function listOrgMembers(id: string) {
  await getOrg(id);
  const members = await db.membership.findMany({
    where: { orgId: id },
    include: { user: { select: { id: true, name: true, email: true, phone: true, active: true } }, role: { select: { name: true } } },
    orderBy: { createdAt: "asc" },
  });
  const invites = await db.invite.findMany({
    where: { orgId: id, acceptedAt: null, expiresAt: { gt: new Date() } },
    select: { id: true, email: true, phone: true, expiresAt: true, role: { select: { name: true } } },
  });
  return { members, pendingInvites: invites };
}

/** Issue a fresh owner invite (the old ones stay valid until they expire or are used). */
export async function resendOwnerInvite(ctx: AdminCtx, id: string, target: { email?: string; phone?: string }) {
  const org = await getOrg(id);
  const owner = await db.role.findFirst({ where: { orgId: id, name: "Owner" } });
  if (!owner) throw invalidState("Organization has no Owner role");
  const email = normEmail(target.email), phone = normPhone(target.phone);
  // "Send again" replaces the invite that is still waiting for this person, so there is only ever one.
  await db.invite.deleteMany({ where: { orgId: id, acceptedAt: null, OR: identityMatch(email, phone) } });
  const rawToken = randomBytes(24).toString("base64url");
  await db.invite.create({
    data: {
      orgId: org.id,
      email,
      phone,
      roleId: owner.id,
      token: hashToken(rawToken),
      expiresAt: new Date(Date.now() + INVITE_DAYS * 86_400_000),
      invitedById: ctx.user.id,
    },
  });
  await audit({ orgId: id, actorUserId: ctx.user.id, actorIsAdmin: true, action: "org.invite", entityType: "organization", entityId: id, after: target });
  return { token: rawToken, url: `/accept-invite?token=${rawToken}`, expiresInDays: INVITE_DAYS };
}

export async function startImpersonation(ctx: AdminCtx, orgId: string, input: { reason: string; readOnly: boolean }, meta: { ip?: string | null; userAgent?: string | null }) {
  const org = await getOrg(orgId);
  if (org.status !== "ACTIVE") throw invalidState("Cannot view a suspended organization");
  const imp = await db.impersonationSession.create({ data: { adminId: ctx.adminId, orgId, reason: input.reason, readOnly: input.readOnly } });
  await createSession({ kind: "TENANT", userId: ctx.user.id, activeOrgId: orgId, impersonationId: imp.id, ...meta });
  await audit({ orgId, actorUserId: ctx.user.id, actorIsAdmin: true, action: "impersonation.start", entityType: "organization", entityId: orgId, reason: input.reason, after: { readOnly: input.readOnly } });
  return { impersonationId: imp.id, orgId, readOnly: input.readOnly };
}

export async function endImpersonation(ctx: AdminCtx) {
  const open = await db.impersonationSession.findMany({ where: { adminId: ctx.adminId, endedAt: null } });
  await db.impersonationSession.updateMany({ where: { adminId: ctx.adminId, endedAt: null }, data: { endedAt: new Date() } });
  await db.session.deleteMany({ where: { kind: "TENANT", userId: ctx.user.id, impersonationId: { not: null } } });
  for (const i of open) await audit({ orgId: i.orgId, actorUserId: ctx.user.id, actorIsAdmin: true, action: "impersonation.end", entityType: "organization", entityId: i.orgId });
  return { ended: open.length };
}

/** Retire an organization: like suspending (everyone signed out, no logins) but filed away from the main list. */
export async function archiveOrg(ctx: AdminCtx, id: string, reason: string) {
  const org = await getOrg(id);
  if (org.status === "ARCHIVED") throw invalidState("Organization is already archived");
  return setOrgStatus(ctx, id, "ARCHIVED", reason, "org.archive");
}

/** Bring an archived organization back to Active. */
export async function restoreOrg(ctx: AdminCtx, id: string, reason: string) {
  const org = await getOrg(id);
  if (org.status !== "ARCHIVED") throw invalidState("Only an archived organization can be restored");
  return setOrgStatus(ctx, id, "ACTIVE", reason, "org.restore");
}

/** Super Admin: delete an unused invite. */
export async function revokeOrgInvite(ctx: AdminCtx, orgId: string, inviteId: string) {
  const inv = await db.invite.findFirst({ where: { id: inviteId, orgId, acceptedAt: null } });
  if (!inv) throw notFound("Invite");
  await db.invite.delete({ where: { id: inviteId } });
  await audit({ orgId, actorUserId: ctx.user.id, actorIsAdmin: true, action: "invite.delete", entityType: "invite", entityId: inviteId, before: { email: inv.email, phone: inv.phone } });
  return { ok: true as const };
}

/** Super Admin: set a new password for anyone in this business (they have no other way back in), signing them out everywhere. */
export async function resetOrgUserPassword(ctx: AdminCtx, orgId: string, userId: string, password: string) {
  const m = await db.membership.findUnique({ where: { orgId_userId: { orgId, userId } }, include: { user: { select: { platformAdmin: { select: { id: true } } } } } });
  if (!m) throw notFound("Member");
  if (m.user.platformAdmin) throw forbidden("Staff passwords are changed from the staff screen");
  await db.user.update({ where: { id: userId }, data: { passwordHash: await hashPassword(password) } });
  await db.session.deleteMany({ where: { userId } });
  await audit({ orgId, actorUserId: ctx.user.id, actorIsAdmin: true, action: "member.password_reset", entityType: "user", entityId: userId });
  return { ok: true as const };
}
