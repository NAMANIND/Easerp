import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

/** Raw Prisma client. Only platform (admin) code and the auth layer may use this directly.
 *  Tenant code must use `tenantDb(orgId)` from ./tenant. */
export const db = globalForPrisma.prisma ?? new PrismaClient();
if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;
