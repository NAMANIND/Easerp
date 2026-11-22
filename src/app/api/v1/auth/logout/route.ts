import { destroySession } from "@/server/auth/session";
import { route } from "@/server/http/route";

/** POST /api/v1/auth/logout */
export const POST = route({ auth: "public", handler: async () => destroySession("TENANT") });
