import { Created, Page, route } from "@/server/http/route";
import { createChallan, listChallans } from "@/server/modules/billing/challans";
import { createChallanBody, listChallansQuery } from "@/server/modules/billing/schemas";

/** GET /api/v1/challans?customerId=&status=&from=&to= */
export const GET = route({
  auth: "tenant",
  permission: "billing:view",
  query: listChallansQuery,
  handler: async ({ ctx, query }) => {
    const { items, nextCursor } = await listChallans(ctx, query);
    return new Page(items, nextCursor);
  },
});

/** POST /api/v1/challans — book + bill number (duplicates rejected), items or amountOnly, optional receivedNow payment. */
export const POST = route({
  auth: "tenant",
  idempotent: true,
  permission: "billing:challan",
  body: createChallanBody,
  handler: async ({ ctx, body }) => new Created(await createChallan(ctx, body)),
});
