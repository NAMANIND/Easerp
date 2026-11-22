import { route } from "@/server/http/route";
import { updateAdminBody } from "@/server/modules/platform-admins/schemas";
import { setAdminActive } from "@/server/modules/platform-admins/service";

/** PATCH /api/admin/admins/:id { active } */
export const PATCH = route({
  auth: "admin",
  body: updateAdminBody,
  handler: ({ ctx, body, params }) => setAdminActive(ctx, params.id!, body.active),
});
