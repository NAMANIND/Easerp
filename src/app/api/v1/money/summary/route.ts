import { route } from "@/server/http/route";
import { moneySummary } from "@/server/modules/money/summary.service";

/** GET /api/v1/money/summary — balances, fund remaining, payables outstanding, untraced total, today's in/out. */
export const GET = route({ auth: "tenant", permission: "money:view", handler: ({ ctx }) => moneySummary(ctx) });
