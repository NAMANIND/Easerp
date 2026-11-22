import { Prisma } from "@prisma/client";
import { db } from "../db/client";
import { AppError } from "./errors";

/**
 * Replay-safe writes for the route() wrapper. A client sends `Idempotency-Key: <uuid>`; the first request with that
 * key runs and its response is stored; a repeat returns the stored response instead of running again.
 *
 * Concurrency: the unique (orgId, key) row is the lock. Two simultaneous requests race on the INSERT; the loser
 * sees a claim with no stored response yet and gets a CONFLICT instead of running a second time.
 */
const STALE_CLAIM_MS = 2 * 60_000; // a claim that never finished (crash) is reusable after this
const KEEP_MS = 48 * 3_600_000;
export const MAX_KEY_LENGTH = 120;

export interface StoredResponse { status: number; body: string }
export type Claim = { replay: StoredResponse } | { claimed: true };

export async function claimIdempotencyKey(orgId: string, key: string, route: string): Promise<Claim> {
  if (key.length > MAX_KEY_LENGTH) throw new AppError("VALIDATION", "Idempotency-Key is too long");
  if (Math.random() < 0.02) await db.idempotencyKey.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - KEEP_MS) } } }).catch(() => undefined);

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      await db.idempotencyKey.create({ data: { orgId, key, route } });
      return { claimed: true };
    } catch (e) {
      if (!(e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002")) throw e;
    }
    const prior = await db.idempotencyKey.findUnique({ where: { orgId_key: { orgId, key } } });
    if (!prior) continue; // released between our insert and read: try to claim again
    if (prior.route !== route) throw new AppError("CONFLICT", "That Idempotency-Key was already used for a different request");
    if (prior.response !== null) return { replay: prior.response as unknown as StoredResponse };
    if (Date.now() - prior.createdAt.getTime() > STALE_CLAIM_MS) {
      await db.idempotencyKey.deleteMany({ where: { orgId, key, response: { equals: Prisma.DbNull } } });
      continue;
    }
    throw new AppError("CONFLICT", "The first request with this Idempotency-Key is still running");
  }
  throw new AppError("CONFLICT", "Could not claim this Idempotency-Key, please retry");
}

export const completeIdempotencyKey = (orgId: string, key: string, stored: StoredResponse) =>
  db.idempotencyKey.update({ where: { orgId_key: { orgId, key } }, data: { response: stored as unknown as Prisma.InputJsonValue } });

/** The request failed: free the key so the client can retry it. */
export const releaseIdempotencyKey = (orgId: string, key: string) =>
  db.idempotencyKey.deleteMany({ where: { orgId, key } }).catch(() => undefined);
