import { Created, route } from "@/server/http/route";
import { createRoleBody } from "@/server/modules/core/schemas";
import { createRole, listRoles } from "@/server/modules/core/service";

/** GET /api/v1/roles */
export const GET = route({ auth: "tenant", permission: "users:manage", handler: ({ ctx }) => listRoles(ctx) });

/** POST /api/v1/roles */
export const POST = route({
  auth: "tenant", idempotent: true,
  permission: "users:manage",
  body: createRoleBody,
  handler: async ({ ctx, body }) => new Created(await createRole(ctx, body)),
});
