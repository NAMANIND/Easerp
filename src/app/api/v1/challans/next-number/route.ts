import { route } from "@/server/http/route";
import { nextChallanNumber } from "@/server/modules/billing/challans";
import { nextNumberQuery } from "@/server/modules/billing/schemas";

/** GET /api/v1/challans/next-number?bookNo= — suggested { bookNo, billNo }: same book, last number + 1. */
export const GET = route({
  auth: "tenant",
  permission: "billing:view",
  query: nextNumberQuery,
  handler: ({ ctx, query }) => nextChallanNumber(ctx, query),
});
