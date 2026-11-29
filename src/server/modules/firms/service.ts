import { randomBytes } from "node:crypto";
import type { z } from "zod";
import { audit } from "../../audit";
import type { TenantCtx } from "../../auth/context";
import { db } from "../../db/client";
import { AppError, forbidden, invalidState, notFound } from "../../http/errors";
import { firmLimit } from "@/shared/firms";
import { normEmail, normPhone } from "@/shared/identity";
import { hashToken } from "../auth/service";
import { assertNotAlreadyInvited } from "../core/invites";
import { assertRoomForFirm, countFirms, createFirmRow, primaryDefaults } from "./core";
import type { addFirmMemberBody, createFirmBody, inviteToFirmBody, renameFirmBody, updateFirmMemberBody } from "./schemas";

// ── who may manage the client's firms ───────────────────────────────────────
/** The client's admin is the Owner of its PRIMARY firm, wherever they are currently signed in. */
export async function isClientAdmin(ctx: TenantCtx): Promise<boolean> {
  if (ctx.actingAdminId) return true; // a platform admin acting for the client
  const m = await db.membership.findFirst({
    where: { userId: ctx.user.id, status: "ACTIVE", org: { clientId: ctx.clientId, isPrimary: true, status: "ACTIVE" }, role: { name: "Owner" } },
    select: { id: true },
  });
  return !!m;
}

async function requireClientAdmin(ctx: TenantCtx) {
  if (!(await isClientAdmin(ctx))) throw forbidden("Only the owner of the primary firm can manage firms");
}

async function firmOfClient(ctx: TenantCtx, firmId: string) {
  const firm = await db.organization.findFirst({ where: { id: firmId, clientId: ctx.clientId } });
  if (!firm) throw notFound("Firm");
  return firm;
}

const actor = (ctx: TenantCtx) => ({ actorUserId: ctx.user.id, actorIsAdmin: ctx.actingAdminId !== null });

// ── list and create ─────────────────────────────────────────────────────────
export async function listFirms(ctx: TenantCtx) {
  const admin = await isClientAdmin(ctx);
  const [client, firms] = await Promise.all([
    db.client.findUniqueOrThrow({ where: { id: ctx.clientId } }),
    db.organization.findMany({
      where: { clientId: ctx.clientId, ...(admin ? {} : { memberships: { some: { userId: ctx.user.id, status: "ACTIVE" } } }) },
      orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }],
      select: {
        id: true, name: true, slug: true, isPrimary: true, status: true, createdAt: true,
        settings: { select: { gstin: true } },
        _count: { select: { memberships: { where: { status: { not: "DISABLED" } } } } },
        memberships: { where: { userId: ctx.user.id }, select: { role: { select: { name: true } }, status: true } },
      },
    }),
  ]);
  const used = await countFirms(db, ctx.clientId);
  const limit = firmLimit(client.maxFirms);
  return {
    client: { id: client.id, name: client.name },
    canManage: admin,
    cap: { max: limit, used, canAdd: admin && used < limit },
    firms: firms.map((f) => ({
      id: f.id, name: f.name, slug: f.slug, isPrimary: f.isPrimary, status: f.status, gstin: f.settings?.gstin ?? null,
      people: f._count.memberships, myRole: f.memberships[0]?.status === "ACTIVE" ? f.memberships[0].role.name : null, current: f.id === ctx.orgId,
    })),
  };
}

/** Add one more firm. The creator becomes its Owner; the plan and modules start the same as the primary firm's. */
export async function createFirm(ctx: TenantCtx, input: z.infer<typeof createFirmBody>) {
  await requireClientAdmin(ctx);
  if (ctx.actingAdminId) throw forbidden("Add the firm from Super Admin instead");
  const firm = await db.$transaction(async (tx) => {
    await assertRoomForFirm(tx, ctx.clientId);
    const base = await primaryDefaults(tx, ctx.clientId);
    const { org, ownerRoleId } = await createFirmRow(tx, { clientId: ctx.clientId, name: input.name, isPrimary: false, planId: base.planId, modules: base.modules });
    await tx.membership.create({ data: { orgId: org.id, userId: ctx.user.id, roleId: ownerRoleId, status: "ACTIVE" } });
    await audit({ orgId: org.id, ...actor(ctx), action: "firm.create", entityType: "organization", entityId: org.id, after: { name: org.name, clientId: ctx.clientId } }, tx);
    return org;
  });
  return { id: firm.id, name: firm.name, slug: firm.slug, isPrimary: false, status: firm.status };
}

export async function renameFirm(ctx: TenantCtx, firmId: string, input: z.infer<typeof renameFirmBody>) {
  await requireClientAdmin(ctx);
  const firm = await firmOfClient(ctx, firmId);
  const updated = await db.organization.update({ where: { id: firmId }, data: { name: input.name } });
  await audit({ orgId: firmId, ...actor(ctx), action: "firm.rename", entityType: "organization", entityId: firmId, before: { name: firm.name }, after: { name: input.name } });
  return { id: updated.id, name: updated.name };
}

// ── people across the client's firms ────────────────────────────────────────
/** Everyone who belongs to at least one of this client's firms, with where. Used to add an existing person to another firm. */
export async function clientPeople(ctx: TenantCtx) {
  await requireClientAdmin(ctx);
  const rows = await db.membership.findMany({
    where: { org: { clientId: ctx.clientId }, status: { not: "DISABLED" } },
    select: { userId: true, user: { select: { id: true, name: true, email: true, phone: true } }, org: { select: { id: true, name: true } }, role: { select: { name: true } } },
    orderBy: { createdAt: "asc" },
  });
  const byUser = new Map<string, { user: (typeof rows)[number]["user"]; firms: { id: string; name: string; role: string }[] }>();
  for (const r of rows) {
    const e = byUser.get(r.userId) ?? { user: r.user, firms: [] };
    e.firms.push({ id: r.org.id, name: r.org.name, role: r.role.name });
    byUser.set(r.userId, e);
  }
  return [...byUser.values()];
}

export async function firmTeam(ctx: TenantCtx, firmId: string) {
  await requireClientAdmin(ctx);
  const firm = await firmOfClient(ctx, firmId);
  const [members, invites, roles] = await Promise.all([
    db.membership.findMany({ where: { orgId: firmId }, orderBy: { createdAt: "asc" }, select: { id: true, status: true, user: { select: { id: true, name: true, email: true, phone: true } }, role: { select: { id: true, name: true } } } }),
    db.invite.findMany({ where: { orgId: firmId, acceptedAt: null, expiresAt: { gt: new Date() } }, select: { id: true, email: true, phone: true, expiresAt: true, role: { select: { name: true } } } }),
    db.role.findMany({ where: { orgId: firmId }, orderBy: { name: "asc" }, select: { id: true, name: true, isSystem: true } }),
  ]);
  return { firm: { id: firm.id, name: firm.name, isPrimary: firm.isPrimary }, members, pendingInvites: invites, roles };
}

async function assertUserRoom(firmId: string) {
  const org = await db.organization.findUniqueOrThrow({ where: { id: firmId }, select: { plan: { select: { maxUsers: true } } } });
  const max = org.plan?.maxUsers;
  if (!max) return;
  const used = (await db.membership.count({ where: { orgId: firmId, status: { not: "DISABLED" } } })) + (await db.invite.count({ where: { orgId: firmId, acceptedAt: null, expiresAt: { gt: new Date() } } }));
  if (used >= max) throw invalidState(`This firm's plan allows ${max} users`);
}

/** Add a person who already belongs to one of this client's firms to another firm, with a role there. */
export async function addFirmMember(ctx: TenantCtx, firmId: string, input: z.infer<typeof addFirmMemberBody>) {
  await requireClientAdmin(ctx);
  await firmOfClient(ctx, firmId);
  const known = await db.membership.findFirst({ where: { userId: input.userId, org: { clientId: ctx.clientId } }, select: { id: true } });
  if (!known) throw notFound("Person");
  const role = await db.role.findFirst({ where: { id: input.roleId, orgId: firmId } });
  if (!role) throw notFound("Role");
  const existing = await db.membership.findUnique({ where: { orgId_userId: { orgId: firmId, userId: input.userId } } });
  if (existing?.status === "ACTIVE") throw new AppError("CONFLICT", "That person is already in this firm");
  await assertUserRoom(firmId);
  const m = await db.membership.upsert({
    where: { orgId_userId: { orgId: firmId, userId: input.userId } },
    create: { orgId: firmId, userId: input.userId, roleId: role.id, status: "ACTIVE" },
    update: { roleId: role.id, status: "ACTIVE" },
  });
  await audit({ orgId: firmId, ...actor(ctx), action: "member.add", entityType: "membership", entityId: m.id, after: { userId: input.userId, role: role.name } });
  return { id: m.id };
}

export async function updateFirmMember(ctx: TenantCtx, firmId: string, memberId: string, input: z.infer<typeof updateFirmMemberBody>) {
  await requireClientAdmin(ctx);
  await firmOfClient(ctx, firmId);
  const m = await db.membership.findFirst({ where: { id: memberId, orgId: firmId }, include: { role: true } });
  if (!m) throw notFound("Member");
  if (m.userId === ctx.user.id) throw invalidState("You cannot change your own role or access here");
  let roleName = m.role.name;
  if (input.roleId) {
    const role = await db.role.findFirst({ where: { id: input.roleId, orgId: firmId } });
    if (!role) throw notFound("Role");
    roleName = role.name;
  }
  const losingOwner = m.role.name === "Owner" && ((input.roleId && roleName !== "Owner") || input.status === "DISABLED");
  if (losingOwner && (await db.membership.count({ where: { orgId: firmId, status: "ACTIVE", role: { name: "Owner" }, id: { not: m.id } } })) === 0) {
    throw invalidState("A firm must keep at least one active Owner");
  }
  const updated = await db.membership.update({ where: { id: m.id }, data: { ...(input.roleId ? { roleId: input.roleId } : {}), ...(input.status ? { status: input.status } : {}) } });
  if (input.status === "DISABLED") await db.session.deleteMany({ where: { kind: "TENANT", userId: m.userId, activeOrgId: firmId } });
  await audit({ orgId: firmId, ...actor(ctx), action: "member.update", entityType: "membership", entityId: m.id, before: { role: m.role.name, status: m.status }, after: { role: roleName, status: input.status ?? m.status } });
  return { id: updated.id };
}

/** Invite someone new to a firm (the link is returned once). */
export async function inviteToFirm(ctx: TenantCtx, firmId: string, input: z.infer<typeof inviteToFirmBody>) {
  await requireClientAdmin(ctx);
  await firmOfClient(ctx, firmId);
  if (!(await db.role.findFirst({ where: { id: input.roleId, orgId: firmId } }))) throw notFound("Role");
  await assertUserRoom(firmId);
  const email = normEmail(input.email), phone = normPhone(input.phone);
  await assertNotAlreadyInvited(firmId, { email, phone });
  const raw = randomBytes(24).toString("base64url");
  await db.invite.create({
    data: { orgId: firmId, email, phone, roleId: input.roleId, token: hashToken(raw), expiresAt: new Date(Date.now() + 7 * 86_400_000), invitedById: ctx.user.id },
  });
  await audit({ orgId: firmId, ...actor(ctx), action: "invite.create", entityType: "invite", after: { email: input.email, phone: input.phone, roleId: input.roleId } });
  return { token: raw, url: `/accept-invite?token=${raw}`, expiresInDays: 7 };
}

/** Delete an unused invite of one of the client's firms. */
export async function revokeFirmInvite(ctx: TenantCtx, firmId: string, inviteId: string) {
  await requireClientAdmin(ctx);
  await firmOfClient(ctx, firmId);
  const inv = await db.invite.findFirst({ where: { id: inviteId, orgId: firmId, acceptedAt: null } });
  if (!inv) throw notFound("Invite");
  await db.invite.delete({ where: { id: inviteId } });
  await audit({ orgId: firmId, ...actor(ctx), action: "invite.delete", entityType: "invite", entityId: inviteId, before: { email: inv.email, phone: inv.phone } });
  return { ok: true as const };
}
