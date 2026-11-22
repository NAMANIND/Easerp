import { route } from "@/server/http/route";
import { setModulesBody } from "@/server/modules/orgs/schemas";
import { setOrgModules } from "@/server/modules/orgs/service";

/** PUT /api/admin/orgs/:id/modules { modules: ["PAYROLL", ...] } — exactly these are enabled. */
export const PUT = route({
  auth: "admin",
  body: setModulesBody,
  handler: ({ ctx, body, params }) => setOrgModules(ctx, params.id!, body.modules),
});
