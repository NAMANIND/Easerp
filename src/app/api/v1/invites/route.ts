import { Created, route } from "@/server/http/route";
import { createInviteBody } from "@/server/modules/core/schemas";
import { createInvite } from "@/server/modules/core/service";

/** POST /api/v1/invites { email|phone, roleId } — returns the invite link once. */
export const POST = route({
  auth: "tenant",
  permission: "users:manage",
  body: createInviteBody,
  handler: async ({ ctx, body }) => new Created(await createInvite(ctx, body)),
});
