import { route } from "@/server/http/route";
import { resetMemberPasswordBody } from "@/server/modules/core/schemas";
import { resetMemberPassword } from "@/server/modules/core/service";

/** POST /api/v1/members/:id/password { password } — an owner sets a new password for a team member who forgot theirs. */
export const POST = route({
  auth: "tenant",
  permission: "users:manage",
  body: resetMemberPasswordBody,
  handler: ({ ctx, params, body }) => resetMemberPassword(ctx, params.id!, body.password),
});
