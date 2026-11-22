import { route } from "@/server/http/route";
import { getTxn, updateTxn } from "@/server/modules/money/txns.service";
import { updateTxnBody } from "@/server/modules/money/schemas";

/** GET /api/v1/txns/:id — the transaction with its links, fund and payable. */
export const GET = route({ auth: "tenant", permission: "money:view", handler: ({ ctx, params }) => getTxn(ctx, params.id!) });

/** PATCH /api/v1/txns/:id { note?, categoryId?, counterpartyName?, siteId?, reference?, date?, amount? } — amount only while nothing is linked. */
export const PATCH = route({
  auth: "tenant",
  permission: "money:view",
  body: updateTxnBody,
  handler: ({ ctx, body, params }) => updateTxn(ctx, params.id!, body),
});
