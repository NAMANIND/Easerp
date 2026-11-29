import { z } from "zod";
import { clientMeta } from "@/server/http/request";
import { route } from "@/server/http/route";
import { inviteInfo } from "@/server/modules/auth/service";

/** GET /api/v1/auth/invite-info?token= — which business an invite is for and whether the person already has a login. */
export const GET = route({
  auth: "public",
  query: z.object({ token: z.string().min(10) }),
  handler: ({ query, req }) => inviteInfo(query.token, clientMeta(req)),
});
