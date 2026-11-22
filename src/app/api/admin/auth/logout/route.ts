import { destroySession } from "@/server/auth/session";
import { route } from "@/server/http/route";

/** POST /api/admin/auth/logout */
export const POST = route({ auth: "public", handler: async () => destroySession("ADMIN") });
