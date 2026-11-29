import { route } from "@/server/http/route";
import { revokeInvite } from "@/server/modules/core/service";

/** DELETE /api/v1/invites/:id — delete an invite that has not been used. */
export const DELETE = route({ auth: "tenant", permission: "users:manage", handler: ({ ctx, params }) => revokeInvite(ctx, params.id!) });
