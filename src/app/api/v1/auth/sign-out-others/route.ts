import { route } from "@/server/http/route";
import { signOutOtherSessions } from "@/server/modules/auth/service";

/** POST /api/v1/auth/sign-out-others — sign out of every other device; this one stays signed in. */
export const POST = route({ auth: "tenant", handler: ({ ctx }) => signOutOtherSessions(ctx) });
