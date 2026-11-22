import { route } from "@/server/http/route";
import { listOrgMembers } from "@/server/modules/orgs/service";

/** GET /api/admin/orgs/:id/members — members and pending invites. */
export const GET = route({ auth: "admin", handler: ({ params }) => listOrgMembers(params.id!) });
