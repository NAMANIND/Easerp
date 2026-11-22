import type { NextRequest } from "next/server";
import { Prisma } from "@prisma/client";
import type { TenantCtx } from "../../auth/context";
import { db } from "../../db/client";
import { AppError } from "../../http/errors";
import { toJson } from "../../http/respond";

/**
 * Replay-safe writes. If the client sends an `Idempotency-Key` header, the same key returns the first
 * response instead of posting a second payment (double taps, retries). Without the header it just runs.
 *
 *   handler: ({ ctx, body, req }) => idempotent(ctx, req, () => createThing(ctx, body))
 */
export async function idempotent<T>(ctx: TenantCtx, req: NextRequest, run: () => Promise<T>): Promise<T> {
  const key = req.headers.get("idempotency-key");
  if (!key) return run();
  if (key.length > 120) throw new AppError("VALIDATION", "Idempotency-Key is too long");

  const route = `${req.method} ${req.nextUrl.pathname}`;
  try {
    await db.idempotencyKey.create({ data: { orgId: ctx.orgId, key, route } });
  } catch (e) {
    if (!(e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002")) throw e;
    const prior = await db.idempotencyKey.findUnique({ where: { orgId_key: { orgId: ctx.orgId, key } } });
    if (prior?.route !== route) throw new AppError("CONFLICT", "That Idempotency-Key was used for a different request");
    if (prior.response === null) throw new AppError("CONFLICT", "The first request with this key is still running");
    return prior.response as T;
  }

  try {
    const result = await run();
    await db.idempotencyKey.update({
      where: { orgId_key: { orgId: ctx.orgId, key } },
      data: { response: JSON.parse(toJson(result)) as Prisma.InputJsonValue },
    });
    return result;
  } catch (e) {
    await db.idempotencyKey.delete({ where: { orgId_key: { orgId: ctx.orgId, key } } }).catch(() => undefined);
    throw e;
  }
}
