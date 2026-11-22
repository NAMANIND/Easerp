import { route } from "@/server/http/route";
import { platformStats } from "@/server/modules/platform-audit/service";

/** GET /api/admin/stats — overview numbers for the admin dashboard. */
export const GET = route({ auth: "admin", handler: () => platformStats() });
