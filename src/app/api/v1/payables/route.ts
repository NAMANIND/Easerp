import { Created, Page, route } from "@/server/http/route";
import { createPayableBody, listPayablesQuery } from "@/server/modules/money/schemas";
import { idempotent } from "@/server/modules/money/idempotency";
import { createPayable, listPayables } from "@/server/modules/money/payables.service";

/** GET /api/v1/payables?status=open|paid|all&q= — credit purchases with paid, remaining and age (oldest first). */
export const GET = route({
  auth: "tenant",
  permission: "money:view",
  query: listPayablesQuery,
  handler: async ({ ctx, query }) => {
    const { items, nextCursor } = await listPayables(ctx, query);
    return new Page(items, nextCursor);
  },
});

/** POST /api/v1/payables { partyName, amount, billDate, dueDate?, categoryId?, siteId?, note? } — "pay later". */
export const POST = route({
  auth: "tenant",
  permission: "money:add",
  body: createPayableBody,
  handler: async ({ ctx, body, req }) => new Created(await idempotent(ctx, req, () => createPayable(ctx, body))),
});
