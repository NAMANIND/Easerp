import { route } from "@/server/http/route";
import { mfaCodeBody } from "@/server/modules/platform-admins/schemas";
import { mfaEnable } from "@/server/modules/platform-admins/mfa.service";

/** POST /api/admin/me/mfa/enable { code } — confirm setup. Returns 8 one-time backup codes, shown only now. */
export const POST = route({ auth: "admin", body: mfaCodeBody, handler: ({ ctx, body }) => mfaEnable(ctx, body.code) });
