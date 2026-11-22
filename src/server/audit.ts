import type { Prisma } from "@prisma/client";
import { db } from "./db/client";

export interface AuditInput {
  orgId?: string | null;
  actorUserId?: string | null;
  actorIsAdmin?: boolean;
  /** "<entity>.<verb>", e.g. "org.create", "worker.void". */
  action: string;
  entityType: string;
  entityId?: string | null;
  before?: unknown;
  after?: unknown;
  reason?: string | null;
}

/** Write an audit row. Pass `tx` to make it part of the caller's transaction. */
/** Any client with an auditLog delegate: the raw db, a raw tx, or a tenant-scoped tx. */
type AuditWriter = { auditLog: { create(args: { data: Prisma.AuditLogUncheckedCreateInput }): PromiseLike<unknown> } };

export async function audit(input: AuditInput, tx: AuditWriter = db) {
  await tx.auditLog.create({
    data: {
      orgId: input.orgId ?? null,
      actorUserId: input.actorUserId ?? null,
      actorIsAdmin: input.actorIsAdmin ?? false,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId ?? null,
      before: input.before === undefined ? undefined : (JSON.parse(JSON.stringify(input.before, bigintToString)) as Prisma.InputJsonValue),
      after: input.after === undefined ? undefined : (JSON.parse(JSON.stringify(input.after, bigintToString)) as Prisma.InputJsonValue),
      reason: input.reason ?? null,
    },
  });
}

const bigintToString = (_k: string, v: unknown) => (typeof v === "bigint" ? v.toString() : v);
