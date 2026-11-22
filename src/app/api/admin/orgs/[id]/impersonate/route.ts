import { route } from "@/server/http/route";
import { clientMeta } from "@/server/http/request";
import { impersonateBody } from "@/server/modules/orgs/schemas";
import { startImpersonation } from "@/server/modules/orgs/service";

/** POST /api/admin/orgs/:id/impersonate { reason, readOnly? } — "view as org". Read-only by default. */
export const POST = route({
  auth: "admin",
  body: impersonateBody,
  handler: ({ ctx, body, params, req }) => startImpersonation(ctx, params.id!, body, clientMeta(req)),
});
