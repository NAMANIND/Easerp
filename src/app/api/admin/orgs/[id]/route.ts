import { route } from "@/server/http/route";
import { updateOrgBody } from "@/server/modules/orgs/schemas";
import { getOrg, updateOrg } from "@/server/modules/orgs/service";

/** GET /api/admin/orgs/:id */
export const GET = route({ auth: "admin", handler: ({ params }) => getOrg(params.id!) });

/** PATCH /api/admin/orgs/:id — rename or change plan. */
export const PATCH = route({
  auth: "admin",
  body: updateOrgBody,
  handler: ({ ctx, body, params }) => updateOrg(ctx, params.id!, body),
});
