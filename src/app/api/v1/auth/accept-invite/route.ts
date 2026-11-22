import { route } from "@/server/http/route";
import { clientMeta } from "@/server/http/request";
import { acceptInviteBody } from "@/server/modules/auth/schemas";
import { acceptInvite } from "@/server/modules/auth/service";

/** POST /api/v1/auth/accept-invite { token, name, password } — creates the account and signs in. */
export const POST = route({
  auth: "public",
  body: acceptInviteBody,
  handler: ({ body, req }) => acceptInvite(body, clientMeta(req)),
});
