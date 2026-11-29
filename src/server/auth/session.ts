import { cacheGet, cacheSet } from "./cache";
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import type { SessionKind } from "@prisma/client";
import { db } from "../db/client";

const COOKIE: Record<SessionKind, string> = { ADMIN: "ease_admin", TENANT: "ease_session" };
const TTL_MS: Record<SessionKind, number> = {
  ADMIN: 12 * 60 * 60 * 1000, // staff sessions are short
  TENANT: 30 * 24 * 60 * 60 * 1000,
};

const sha256 = (v: string) => createHash("sha256").update(v).digest("hex");

export async function createSession(input: {
  kind: SessionKind;
  userId: string;
  activeOrgId?: string | null;
  impersonationId?: string | null;
  ip?: string | null;
  userAgent?: string | null;
}) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + TTL_MS[input.kind]);
  await db.session.create({
    data: {
      kind: input.kind,
      userId: input.userId,
      tokenHash: sha256(token),
      expiresAt,
      activeOrgId: input.activeOrgId ?? null,
      impersonationId: input.impersonationId ?? null,
      ipAddress: input.ip ?? null,
      userAgent: input.userAgent ?? null,
    },
  });
  const jar = await cookies();
  jar.set(COOKIE[input.kind], token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });
}

/** Look up the current session for a surface. Returns null when missing, unknown or expired. */
type SessionWithUser = NonNullable<Awaited<ReturnType<typeof loadSession>>>;
const loadSession = (tokenHash: string) => db.session.findUnique({ where: { tokenHash }, include: { user: true } });

export async function readSession(kind: SessionKind) {
  const token = (await cookies()).get(COOKIE[kind])?.value;
  if (!token) return null;
  const tokenHash = sha256(token);
  // Cached for a minute and cleared on any session/user write (auth/cache.ts), so logout still bites at once.
  const cached = cacheGet<SessionWithUser>(`session:${tokenHash}`);
  const session = cached ?? await db.session.findUnique({
    relationLoadStrategy: "join", // one round trip instead of two
    where: { tokenHash },
    include: { user: true },
  });
  if (!session || session.kind !== kind || session.expiresAt < new Date() || !session.user.active) {
    return null;
  }
  if (!cached) cacheSet(`session:${tokenHash}`, session);
  return session;
}

export async function destroySession(kind: SessionKind) {
  const jar = await cookies();
  const token = jar.get(COOKIE[kind])?.value;
  if (token) await db.session.deleteMany({ where: { tokenHash: sha256(token) } });
  jar.delete(COOKIE[kind]);
}
