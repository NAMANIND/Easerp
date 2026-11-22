import { Created, route } from "@/server/http/route";
import { createAdminBody } from "@/server/modules/platform-admins/schemas";
import { createAdmin, listAdmins } from "@/server/modules/platform-admins/service";

/** GET /api/admin/admins — platform staff. */
export const GET = route({ auth: "admin", handler: () => listAdmins() });

/** POST /api/admin/admins — add a staff member. */
export const POST = route({
  auth: "admin",
  body: createAdminBody,
  handler: async ({ ctx, body }) => new Created(await createAdmin(ctx, body)),
});
