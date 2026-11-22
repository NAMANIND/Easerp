import { route } from "@/server/http/route";
import { getPayable } from "@/server/modules/money/payables.service";

/** GET /api/v1/payables/:id — with its payments. */
export const GET = route({ auth: "tenant", permission: "money:view", handler: ({ ctx, params }) => getPayable(ctx, params.id!) });
