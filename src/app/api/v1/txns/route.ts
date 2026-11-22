import { Created, Page, route } from "@/server/http/route";
import { createTxnBody, listTxnsQuery } from "@/server/modules/money/schemas";
import { idempotent } from "@/server/modules/money/idempotency";
import { createTxn, listTxns } from "@/server/modules/money/txns.service";

/** GET /api/v1/txns?direction=&from=&to=&q=&categoryId=&siteId=&accountId=&contractId=&chip=&voided= */
export const GET = route({
  auth: "tenant",
  permission: "money:view",
  query: listTxnsQuery,
  handler: async ({ ctx, query }) => {
    const { items, nextCursor } = await listTxns(ctx, query);
    return new Page(items, nextCursor);
  },
});

/**
 * POST /api/v1/txns — manual money in (direction IN, becomes a fund) or out (direction OUT, optional funds split).
 * Needs money:receive for IN, money:add for OUT. Send an Idempotency-Key header to make retries safe.
 */
export const POST = route({
  auth: "tenant",
  permission: "money:view",
  body: createTxnBody,
  handler: async ({ ctx, body, req }) => new Created(await idempotent(ctx, req, () => createTxn(ctx, body))),
});
