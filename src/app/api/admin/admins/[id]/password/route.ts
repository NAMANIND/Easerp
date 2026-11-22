import { route } from "@/server/http/route";
import { setAdminPasswordBody } from "@/server/modules/platform-admins/schemas";
import { setAdminPassword } from "@/server/modules/platform-admins/service";

/** POST /api/admin/admins/:id/password { password } — set another staff member's password and sign them out everywhere. */
export const POST = route({ auth: "admin", body: setAdminPasswordBody, handler: ({ ctx, body, params }) => setAdminPassword(ctx, params.id!, body.password) });
