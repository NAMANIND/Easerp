import { route } from "@/server/http/route";
import { reasonBody } from "@/server/modules/orgs/schemas";
import { archiveOrg } from "@/server/modules/orgs/service";

/** POST /api/admin/orgs/:id/archive { reason } — retire an organization. Signs everyone out; nothing is deleted. */
export const POST = route({ auth: "admin", body: reasonBody, handler: ({ ctx, body, params }) => archiveOrg(ctx, params.id!, body.reason) });
