import { route } from "@/server/http/route";
import { mfaSetup } from "@/server/modules/platform-admins/mfa.service";

/** POST /api/admin/me/mfa/setup — start two-step setup: returns the secret, otpauth link and a QR image. Nothing is on yet. */
export const POST = route({ auth: "admin", handler: ({ ctx }) => mfaSetup(ctx) });
