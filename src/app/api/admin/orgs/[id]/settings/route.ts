import { route } from "@/server/http/route";
import { orgSettingsPatch } from "@/server/modules/orgs/schemas";
import { updateOrgSettings } from "@/server/modules/orgs/service";

/** PATCH /api/admin/orgs/:id/settings — edit a client's business settings (support use; audited). */
export const PATCH = route({
  auth: "admin",
  body: orgSettingsPatch,
  handler: ({ ctx, body, params }) => updateOrgSettings(ctx, params.id!, body),
});
