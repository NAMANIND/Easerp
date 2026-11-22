import { Created, route } from "@/server/http/route";
import { payPayableBody } from "@/server/modules/money/schemas";
import { idempotent } from "@/server/modules/money/idempotency";
import { payPayable } from "@/server/modules/money/payables.service";

/** POST /api/v1/payables/:id/pay { amount, date, accountId, funds?, reference?, note? } — full or part payment. */
export const POST = route({
  auth: "tenant",
  permission: "money:add",
  body: payPayableBody,
  handler: async ({ ctx, body, params, req }) => new Created(await idempotent(ctx, req, () => payPayable(ctx, params.id!, body))),
});
