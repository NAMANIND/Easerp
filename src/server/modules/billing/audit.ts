import type { Prisma } from "@prisma/client";
import type { TenantCtx } from "../../auth/context";
import type { Tx } from "../money/posting";

const plain = (v: unknown) => JSON.parse(JSON.stringify(v, (_k, x) => (typeof x === "bigint" ? x.toString() : x))) as Prisma.InputJsonValue;

/** Audit row written inside the caller's tenant transaction (the shared `audit()` only takes a raw client). */
export async function auditIn(
  tx: Tx,
  ctx: TenantCtx,
  e: { action: string; entityType: string; entityId?: string | null; before?: unknown; after?: unknown; reason?: string | null },
) {
  await tx.auditLog.create({
    data: {
      orgId: ctx.orgId, actorUserId: ctx.user.id, actorIsAdmin: ctx.actingAdminId !== null,
      action: e.action, entityType: e.entityType, entityId: e.entityId ?? null,
      before: e.before === undefined ? undefined : plain(e.before),
      after: e.after === undefined ? undefined : plain(e.after),
      reason: e.reason ?? null,
    } as never,
  });
}
