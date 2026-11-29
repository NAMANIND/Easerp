import { route } from "@/server/http/route";
import { resetMemberPasswordBody } from "@/server/modules/core/schemas";
import { resetOrgUserPassword } from "@/server/modules/orgs/service";

/** POST /api/admin/orgs/:id/members/:userId/password { password } — Super Admin sets a new password for a locked-out user. */
export const POST = route({
  auth: "admin",
  body: resetMemberPasswordBody,
  handler: ({ ctx, params, body }) => resetOrgUserPassword(ctx, params.id!, params.userId!, body.password),
});
