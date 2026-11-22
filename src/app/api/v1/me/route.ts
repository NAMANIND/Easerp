import { route } from "@/server/http/route";
import { getMe } from "@/server/modules/core/service";

/** GET /api/v1/me — user, active org, permissions and enabled modules. The client app boots from this. */
export const GET = route({ auth: "tenant", handler: ({ ctx }) => getMe(ctx) });
