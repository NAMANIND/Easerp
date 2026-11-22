import { Prisma } from "@prisma/client";
import { db } from "./client";

/** Models that carry an `orgId` column. Every query on these is automatically scoped. */
const TENANT_MODELS = new Set<string>(
  Prisma.dmmf.datamodel.models
    .filter((m) => m.fields.some((f) => f.name === "orgId" && f.kind === "scalar"))
    // OrgSettings uses orgId as its primary key and is handled the same way.
    .map((m) => m.name),
);

const WHERE_OPS = new Set([
  "findFirst", "findFirstOrThrow", "findMany", "count", "aggregate", "groupBy",
  "updateMany", "deleteMany",
]);
const UNIQUE_OPS = new Set(["findUnique", "findUniqueOrThrow", "update", "delete", "upsert"]);

/**
 * Tenant-scoped Prisma client. Reads/updates are filtered by orgId and creates are stamped with it,
 * so a service can never touch another organization's rows by accident.
 */
export function tenantDb(orgId: string) {
  return db.$extends({
    name: "tenant-scope",
    query: {
      $allModels: {
        async $allOperations({ model, operation, args, query }) {
          if (!TENANT_MODELS.has(model)) return query(args);
          const a = args as Record<string, any>;
          if (WHERE_OPS.has(operation) || UNIQUE_OPS.has(operation)) {
            a.where = { ...(a.where ?? {}), orgId };
          }
          if (operation === "create") a.data = { ...a.data, orgId };
          if (operation === "createMany") {
            a.data = (Array.isArray(a.data) ? a.data : [a.data]).map((d: object) => ({ ...d, orgId }));
          }
          if (operation === "upsert") {
            a.create = { ...a.create, orgId };
          }
          return query(a as never);
        },
      },
    },
  });
}

export type TenantDb = ReturnType<typeof tenantDb>;
