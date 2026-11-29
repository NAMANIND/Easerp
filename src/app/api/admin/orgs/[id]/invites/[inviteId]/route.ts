import { route } from "@/server/http/route";
import { revokeOrgInvite } from "@/server/modules/orgs/service";

/** DELETE /api/admin/orgs/:id/invites/:inviteId — delete an unused invite. */
export const DELETE = route({ auth: "admin", handler: ({ ctx, params }) => revokeOrgInvite(ctx, params.id!, params.inviteId!) });
