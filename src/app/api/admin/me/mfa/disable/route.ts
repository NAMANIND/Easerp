import { route } from "@/server/http/route";
import { mfaDisableBody } from "@/server/modules/platform-admins/schemas";
import { mfaDisable } from "@/server/modules/platform-admins/mfa.service";

/** POST /api/admin/me/mfa/disable { password, code } — turn two-step sign-in off. */
export const POST = route({ auth: "admin", body: mfaDisableBody, handler: ({ ctx, body }) => mfaDisable(ctx, body.password, body.code) });
