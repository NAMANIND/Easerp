import { PrismaClient } from "@prisma/client";
import { invalidateAfterWrite } from "../auth/cache";

/** Tables the sign-in cache is built from. Any write to them clears the cache (see auth/cache.ts). */
const AUTH_MODELS = new Set(["Session", "User", "Role", "Membership", "Organization", "OrgModule", "PlatformAdmin", "ImpersonationSession", "Client"]);
const READS = new Set(["findUnique", "findUniqueOrThrow", "findFirst", "findFirstOrThrow", "findMany", "count", "aggregate", "groupBy"]);

function create(): PrismaClient {
  const base = new PrismaClient({
    // The database is a network hop away, so a transaction with many statements needs more than the 5s default,
    // and a busy pool should wait rather than fail the request.
    transactionOptions: { maxWait: 10_000, timeout: 30_000 },
  });
  // Typed as the plain client on purpose: the extension only observes writes, it changes no query or result.
  return base.$extends({
    name: "auth-cache-invalidation",
    query: {
      $allModels: {
        async $allOperations({ model, operation, args, query }) {
          const result = await query(args);
          if (AUTH_MODELS.has(model) && !READS.has(operation)) invalidateAfterWrite();
          return result;
        },
      },
    },
  }) as unknown as PrismaClient;
}

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

/** Raw Prisma client. Only platform (admin) code and the auth layer may use this directly.
 *  Tenant code must use `tenantDb(orgId)` from ./tenant. */
export const db = globalForPrisma.prisma ?? create();
if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;
// Open the first connection now instead of during the first user's request.
void db.$connect().catch(() => undefined);
