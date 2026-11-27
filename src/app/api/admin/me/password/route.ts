import { clientMeta } from "@/server/http/request";
import { route } from "@/server/http/route";
import { changeOwnPasswordBody } from "@/server/modules/platform-admins/schemas";
import { changeOwnAdminPassword } from "@/server/modules/platform-admins/service";

/** POST /api/admin/me/password { currentPassword, newPassword } — change your own staff password; other sign-ins end. */
export const POST = route({
  auth: "admin",
  body: changeOwnPasswordBody,
  handler: ({ ctx, body, req }) => changeOwnAdminPassword(ctx, body, clientMeta(req)),
});
