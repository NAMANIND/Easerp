import { route } from "@/server/http/route";
import { getTxn } from "@/server/modules/money/txns.service";

/** GET /api/v1/txns/:id — the transaction with its links, fund and payable. */
export const GET = route({ auth: "tenant", permission: "money:view", handler: ({ ctx, params }) => getTxn(ctx, params.id!) });
