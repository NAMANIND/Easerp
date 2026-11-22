import { route } from "@/server/http/route";
import { getFundStatement } from "@/server/modules/money/funds.service";

/** GET /api/v1/funds/:id/statement — received, spent, left, expenses taken, untraced warning. */
export const GET = route({ auth: "tenant", permission: "money:view", handler: ({ ctx, params }) => getFundStatement(ctx, params.id!) });
