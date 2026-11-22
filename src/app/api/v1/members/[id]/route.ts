import { route } from "@/server/http/route";
import { updateMemberBody } from "@/server/modules/core/schemas";
import { updateMember } from "@/server/modules/core/service";

/** PATCH /api/v1/members/:id { roleId?, status?, siteIds? } */
export const PATCH = route({
  auth: "tenant",
  permission: "users:manage",
  body: updateMemberBody,
  handler: ({ ctx, body, params }) => updateMember(ctx, params.id!, body),
});
