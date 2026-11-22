import { route } from "@/server/http/route";
import { endImpersonation } from "@/server/modules/orgs/service";

/** POST /api/admin/impersonation/end — stop viewing a client org. */
export const POST = route({ auth: "admin", handler: ({ ctx }) => endImpersonation(ctx) });
