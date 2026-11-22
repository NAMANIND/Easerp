import { route } from "@/server/http/route";
import { reasonBody } from "@/server/modules/orgs/schemas";
import { restoreOrg } from "@/server/modules/orgs/service";

/** POST /api/admin/orgs/:id/restore { reason } — bring an archived organization back to Active. */
export const POST = route({ auth: "admin", body: reasonBody, handler: ({ ctx, body, params }) => restoreOrg(ctx, params.id!, body.reason) });
