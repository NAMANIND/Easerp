import { route } from "@/server/http/route";
import { revokeFirmInvite } from "@/server/modules/firms/service";

/** DELETE /api/v1/firms/:id/invites/:inviteId — delete an unused invite of that firm. */
export const DELETE = route({ auth: "tenant", handler: ({ ctx, params }) => revokeFirmInvite(ctx, params.id!, params.inviteId!) });
