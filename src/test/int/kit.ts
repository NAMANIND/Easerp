/**
 * Helpers for integration tests. Everything goes through the REAL services and route handlers; only cookies
 * are faked (see setup.ts). Names are unique per call so tests never collide.
 */
import { randomUUID } from "node:crypto";
import { NextRequest } from "next/server";
import type { ModuleKey } from "@prisma/client";
import type { ZodType, z } from "zod";
import { db } from "@/server/db/client";
import { loadAdminCtx, loadTenantCtx, type AdminCtx, type TenantCtx } from "@/server/auth/context";
import { hashPassword } from "@/server/auth/password";
import { acceptInvite, adminLogin, tenantLogin } from "@/server/modules/auth/service";
import { createOrg } from "@/server/modules/orgs/service";
import { clearCookies } from "./cookies";

export const PASSWORD = "Test-Passw0rd!";
export const VALID_GSTIN = "27AAPFU0939F1ZV"; // Maharashtra (27)
export const uid = () => randomUUID().slice(0, 8);

/** Parse with the real Zod schema so services receive exactly what the route would give them. */
export const parse = <S extends ZodType>(schema: S, value: unknown): z.output<S> => schema.parse(value);

export const d = (iso: string) => new Date(iso + "T00:00:00.000Z");
export const rupees = (n: number) => BigInt(Math.round(n * 100));

/** Catch an error from an async call so a test can assert on its code. */
export async function errorOf(fn: () => Promise<unknown>): Promise<{ code?: string; message: string; status?: number } | null> {
  try { await fn(); return null; } catch (e) { const x = e as { code?: string; message: string; status?: number }; return { code: x.code, message: x.message, status: x.status }; }
}

// ── people ──────────────────────────────────────────────────────────────────
/** A platform admin signed in (admin cookie set). */
export async function newAdmin(): Promise<AdminCtx> {
  const email = `admin-${uid()}@test.local`;
  const user = await db.user.create({ data: { name: "Test Admin", email, passwordHash: await hashPassword(PASSWORD) } });
  await db.platformAdmin.create({ data: { userId: user.id } });
  await adminLogin(email, PASSWORD, undefined, { ip: `ip-${uid()}` });
  return loadAdminCtx();
}

export interface TestOrg { id: string; name: string; ownerEmail: string; owner: TenantCtx; admin: AdminCtx }

/** A brand-new organization created the real way (createOrg + accept invite). Leaves the Owner signed in. */
export async function newOrg(admin: AdminCtx, opts: { modules?: ModuleKey[]; gstin?: string | null; name?: string } = {}): Promise<TestOrg> {
  const ownerEmail = `owner-${uid()}@test.local`;
  const name = opts.name ?? `Org ${uid()}`;
  const gstin = opts.gstin === undefined ? VALID_GSTIN : opts.gstin;
  const created = await createOrg(admin, {
    name,
    ...(opts.modules ? { modules: opts.modules } : {}),
    ...(gstin ? { profile: { gstin, legalName: name, address: "1 Test Road" } } : { profile: { legalName: name } }),
    owner: { name: "Owner", email: ownerEmail },
  } as never);
  await acceptInvite({ token: created.ownerInvite!.token, name: "Owner", password: PASSWORD }, { ip: `ip-${uid()}` });
  return { id: created.id, name, ownerEmail, owner: await loadTenantCtx(), admin };
}

/** Add a member with a system role (Viewer, Supervisor, Accountant, "Billing clerk") and sign in as them. */
export async function addMember(orgId: string, roleName: string): Promise<{ ctx: TenantCtx; email: string; userId: string }> {
  const role = await db.role.findFirstOrThrow({ where: { orgId, name: roleName } });
  const email = `${roleName.toLowerCase().replace(/\W+/g, "")}-${uid()}@test.local`;
  const user = await db.user.create({ data: { name: roleName, email, passwordHash: await hashPassword(PASSWORD) } });
  await db.membership.create({ data: { orgId, userId: user.id, roleId: role.id, status: "ACTIVE" } });
  return { ctx: await signInAs(email), email, userId: user.id };
}

/** Sign in through the real login service (sets the cookie) and load the tenant context. */
export async function signInAs(email: string): Promise<TenantCtx> {
  await tenantLogin(email, PASSWORD, { ip: `ip-${uid()}` });
  return loadTenantCtx();
}

// ── routes ──────────────────────────────────────────────────────────────────
type Handler = (req: NextRequest, ctx: { params: Promise<Record<string, string>> }) => Promise<Response>;

/** Call a real route handler as the browser would: cookies from the jar, JSON in, JSON out. */
export async function call(handler: Handler, opts: { method?: string; url?: string; body?: unknown; headers?: Record<string, string>; params?: Record<string, string> } = {}) {
  const method = opts.method ?? "GET";
  const req = new NextRequest(`http://localhost${opts.url ?? "/api/test"}`, {
    method,
    headers: { ...(opts.body !== undefined ? { "content-type": "application/json" } : {}), ...opts.headers },
    body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
  });
  const res = await handler(req, { params: Promise.resolve(opts.params ?? {}) });
  const text = await res.text();
  let json: { data?: unknown; error?: { code: string; message: string; fields?: Record<string, string> }; meta?: unknown } = {};
  try { json = JSON.parse(text); } catch { /* not json */ }
  return { status: res.status, json, text, headers: res.headers };
}

export { clearCookies };

// ── common fixtures ─────────────────────────────────────────────────────────
export const cashAccountId = async (ctx: TenantCtx) => (await ctx.db.moneyAccount.findFirstOrThrow({ where: { kind: "CASH" } })).id;
