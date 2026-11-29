import type { ModuleKey, Session, User } from "@prisma/client";
import { db } from "../db/client";
import { tenantDb, type TenantDb } from "../db/tenant";
import { AppError, forbidden } from "../http/errors";
import { AREA_MODULE, PERMISSIONS, type Permission } from "../permissions";
import { cacheGet, cacheSet } from "./cache";
import { readSession } from "./session";

export interface AdminCtx {
  kind: "admin";
  user: User;
  adminId: string;
  session: Session;
}

export interface TenantCtx {
  kind: "tenant";
  user: User;
  orgId: string;
  /** The client (customer account) this firm belongs to, and whether it is the primary firm. */
  clientId: string;
  isPrimary: boolean;
  /** Name of the signed-in user's role in this firm ("Owner" for an admin viewing as support). */
  roleName: string;
  session: Session;
  permissions: ReadonlySet<Permission>;
  modules: ReadonlySet<ModuleKey>;
  /** True while a platform admin is viewing the org: every write is rejected. */
  readOnly: boolean;
  /** Set when acting as a platform admin (impersonation). Audit rows record this. */
  actingAdminId: string | null;
  /** Tenant-scoped database. Always use this in tenant services, never the raw `db`. */
  db: TenantDb;
  can(permission: Permission): boolean;
  /** Throws FORBIDDEN / MODULE_DISABLED unless allowed. */
  require(permission: Permission): void;
}

export async function loadAdminCtx(): Promise<AdminCtx> {
  const session = await readSession("ADMIN");
  if (!session) throw new AppError("UNAUTHENTICATED", "Sign in required");
  const adminKey = `admin:${session.userId}`;
  const admin = cacheGet<Awaited<ReturnType<typeof db.platformAdmin.findUnique>>>(adminKey) ?? cacheSet(adminKey, await db.platformAdmin.findUnique({ where: { userId: session.userId } }));
  if (!admin?.active) throw forbidden("Not a platform admin");
  return { kind: "admin", user: session.user, adminId: admin.id, session };
}

export async function loadTenantCtx(): Promise<TenantCtx> {
  const session = await readSession("TENANT");
  if (!session) throw new AppError("UNAUTHENTICATED", "Sign in required");

  let orgId = session.activeOrgId;
  let permissions: Permission[] = [];
  let readOnly = false;
  let roleName = "Owner";
  let actingAdminId: string | null = null;

  // Each database round trip costs the network latency to Postgres, so independent reads run together.
  const orgOf = (id: string) => db.organization.findUnique({ relationLoadStrategy: "join", where: { id }, include: { modules: true } });
  const membershipOf = (o: string, userId: string) => db.membership.findUnique({ relationLoadStrategy: "join", where: { orgId_userId: { orgId: o, userId } }, include: { role: true } });
  let org: Awaited<ReturnType<typeof orgOf>>;

  if (session.impersonationId) {
    const imp = await db.impersonationSession.findUnique({ where: { id: session.impersonationId } });
    if (!imp || imp.endedAt) throw new AppError("UNAUTHENTICATED", "Impersonation ended");
    orgId = imp.orgId;
    permissions = [...PERMISSIONS];
    readOnly = imp.readOnly;
    actingAdminId = imp.adminId;
    org = await orgOf(orgId);
  } else {
    if (!orgId) throw new AppError("UNAUTHENTICATED", "No active organization");
    // Role and organization are read together and cached for a minute; any write to either clears the cache.
    const key = `tenant:${orgId}:${session.userId}`;
    const hit = cacheGet<{ membership: Awaited<ReturnType<typeof membershipOf>>; found: Awaited<ReturnType<typeof orgOf>> }>(key);
    const [membership, found] = hit ? [hit.membership, hit.found] : await Promise.all([membershipOf(orgId, session.userId), orgOf(orgId)]);
    if (!hit && membership && found) cacheSet(key, { membership, found });
    if (!membership || membership.status !== "ACTIVE") throw forbidden("No access to this organization");
    roleName = membership.role.name;
    // A role is a template. A person on custom access has exactly their own list instead of the role's.
    permissions = (membership.customAccess ? membership.customPermissions : membership.role.permissions).filter((p): p is Permission =>
      (PERMISSIONS as readonly string[]).includes(p),
    );
    org = found;
  }

  if (!org) throw new AppError("UNAUTHENTICATED", "Organization not found");
  if (org.status !== "ACTIVE") throw new AppError("ORG_SUSPENDED", "This account is suspended");

  const perms = new Set(permissions);
  const modules = new Set(org.modules.filter((m) => m.enabled).map((m) => m.module));

  const ctx: TenantCtx = {
    kind: "tenant",
    user: session.user,
    orgId,
    clientId: org.clientId,
    isPrimary: org.isPrimary,
    roleName,
    session,
    permissions: perms,
    modules,
    readOnly,
    actingAdminId,
    db: tenantDb(orgId),
    can: (p) => perms.has(p) && moduleAllows(modules, p),
    require(p) {
      if (!perms.has(p)) throw forbidden();
      if (!moduleAllows(modules, p)) throw new AppError("MODULE_DISABLED", "This module is not enabled");
    },
  };
  return ctx;
}

function moduleAllows(modules: ReadonlySet<ModuleKey>, p: Permission) {
  const needed = AREA_MODULE[p.split(":")[0]!];
  return !needed || modules.has(needed);
}
