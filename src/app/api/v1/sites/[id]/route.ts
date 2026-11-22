import { route } from "@/server/http/route";
import { updateSiteBody } from "@/server/modules/core/schemas";
import { updateSite } from "@/server/modules/core/service";

/** PATCH /api/v1/sites/:id */
export const PATCH = route({
  auth: "tenant",
  permission: "settings:edit",
  body: updateSiteBody,
  handler: ({ ctx, body, params }) => updateSite(ctx, params.id!, body),
});
