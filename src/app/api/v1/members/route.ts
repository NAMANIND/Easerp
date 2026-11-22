import { route } from "@/server/http/route";
import { listMembers } from "@/server/modules/core/service";

/** GET /api/v1/members — members and pending invites. */
export const GET = route({ auth: "tenant", permission: "users:manage", handler: ({ ctx }) => listMembers(ctx) });
