import { route } from "@/server/http/route";
import { updateRoleBody } from "@/server/modules/core/schemas";
import { updateRole } from "@/server/modules/core/service";

/** PATCH /api/v1/roles/:id */
export const PATCH = route({
  auth: "tenant",
  permission: "users:manage",
  body: updateRoleBody,
  handler: ({ ctx, body, params }) => updateRole(ctx, params.id!, body),
});
