import { Page, route } from "@/server/http/route";
import { listFundsQuery } from "@/server/modules/money/schemas";
import { listFunds } from "@/server/modules/money/funds.service";

/** GET /api/v1/funds?status=active|finished|all&contractId= — each money-in with spent / remaining. */
export const GET = route({
  auth: "tenant",
  permission: "money:view",
  query: listFundsQuery,
  handler: async ({ ctx, query }) => {
    const { items, nextCursor } = await listFunds(ctx, query);
    return new Page(items, nextCursor);
  },
});
