import { route } from "@/server/http/route";
import { reasonBody } from "@/server/modules/orgs/schemas";
import { setOrgStatus } from "@/server/modules/orgs/service";

/** POST /api/admin/orgs/:id/reactivate { reason } */
export const POST = route({
  auth: "admin",
  body: reasonBody,
  handler: ({ ctx, body, params }) => setOrgStatus(ctx, params.id!, "ACTIVE", body.reason),
});
