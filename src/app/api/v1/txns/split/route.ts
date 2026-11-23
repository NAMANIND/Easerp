import { Created, route } from "@/server/http/route";
import { createSplitTxnBody } from "@/server/modules/money/schemas";
import { createSplitTxn } from "@/server/modules/money/txns.service";

/**
 * POST /api/v1/txns/split — one payment taken from several accounts (cash + bank...). Each leg is paid from one
 * account and traced to funds held in that account. Saved as one entry per account sharing a groupId.
 */
export const POST = route({
  auth: "tenant",
  idempotent: true,
  permission: "money:add",
  body: createSplitTxnBody,
  handler: async ({ ctx, body }) => new Created(await createSplitTxn(ctx, body)),
});
