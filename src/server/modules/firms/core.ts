import type { ModuleKey, Prisma } from "@prisma/client";
import { randomBytes } from "node:crypto";
import { AppError, conflict, notFound } from "../../http/errors";
import { firmLimit } from "@/shared/firms";
import { seedOrganization } from "../core/org-defaults";

type Tx = Prisma.TransactionClient;

export const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);

/** Firms that count toward the cap (archived ones free their place). */
export const countFirms = (tx: Tx, clientId: string) => tx.organization.count({ where: { clientId, status: { not: "ARCHIVED" } } });

/** Throws when the client already has as many firms as it may have. */
export async function assertRoomForFirm(tx: Tx, clientId: string) {
  const client = await tx.client.findUnique({ where: { id: clientId } });
  if (!client) throw notFound("Client");
  const limit = firmLimit(client.maxFirms);
  const used = await countFirms(tx, clientId);
  if (used >= limit) throw new AppError("INVALID_STATE", `This account can have up to ${limit} firm${limit === 1 ? "" : "s"}, and all ${limit} are in use`);
  return { client, limit, used };
}

/** A slug nobody else has: the name's slug, with a short suffix only if it is taken. */
export async function freeSlug(tx: Tx, wanted: string) {
  const base = slugify(wanted) || "firm";
  if (!(await tx.organization.findUnique({ where: { slug: base } }))) return base;
  for (let i = 0; i < 5; i++) {
    const s = `${base.slice(0, 34)}-${randomBytes(2).toString("hex")}`;
    if (!(await tx.organization.findUnique({ where: { slug: s } }))) return s;
  }
  throw conflict("Could not find a free short name for this firm; try a different name");
}

/** What a new additional firm starts from: the primary firm's plan and enabled modules. */
export async function primaryDefaults(tx: Tx, clientId: string): Promise<{ planId: string | null; modules: ModuleKey[] }> {
  const primary = await tx.organization.findFirst({ where: { clientId, isPrimary: true }, include: { modules: true } });
  if (!primary) throw notFound("Primary firm");
  return { planId: primary.planId, modules: primary.modules.filter((m) => m.enabled).map((m) => m.module) };
}

/**
 * Creates the firm row and everything a firm needs to be usable (roles, categories, cash account, numbering…).
 * The caller decides who becomes its Owner. Used by both Super Admin and a client's own owner.
 */
export async function createFirmRow(tx: Tx, input: { clientId: string; name: string; slug?: string; isPrimary: boolean; planId: string | null; modules: ModuleKey[]; profile?: Prisma.OrgSettingsUncheckedCreateInput }) {
  const slug = input.slug ?? (await freeSlug(tx, input.name));
  const org = await tx.organization.create({ data: { name: input.name, slug, clientId: input.clientId, isPrimary: input.isPrimary, planId: input.planId } });
  const { ownerRoleId } = await seedOrganization(tx, org.id, input.modules, input.profile ?? { legalName: input.name });
  return { org, ownerRoleId };
}
