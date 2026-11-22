import { clientMeta } from "@/server/http/request";
import { route } from "@/server/http/route";
import { changePasswordBody } from "@/server/modules/auth/schemas";
import { changePassword } from "@/server/modules/auth/service";

/** POST /api/v1/auth/change-password { currentPassword, newPassword } — signs out every other device. */
export const POST = route({
  auth: "tenant",
  body: changePasswordBody,
  handler: ({ ctx, body, req }) => changePassword(ctx, body, clientMeta(req)),
});
