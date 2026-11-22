import { Created, route } from "@/server/http/route";
import { createTransferBody } from "@/server/modules/money/schemas";
import { idempotent } from "@/server/modules/money/idempotency";
import { createTransfer } from "@/server/modules/money/txns.service";

/** POST /api/v1/transfers { amount, date, fromAccountId, toAccountId, note? } — cash ⇄ bank; not income or expense. */
export const POST = route({
  auth: "tenant",
  permission: "money:transfer",
  body: createTransferBody,
  handler: async ({ ctx, body, req }) => new Created(await idempotent(ctx, req, () => createTransfer(ctx, body))),
});
