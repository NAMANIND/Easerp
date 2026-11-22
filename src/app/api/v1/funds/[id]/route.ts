import { route } from "@/server/http/route";
import { updateFundBody } from "@/server/modules/money/schemas";
import { updateFund } from "@/server/modules/money/funds.service";

/** PATCH /api/v1/funds/:id { name?, contractId? } — rename a fund or tag it to a contract. */
export const PATCH = route({
  auth: "tenant",
  permission: "money:add",
  body: updateFundBody,
  handler: ({ ctx, body, params }) => updateFund(ctx, params.id!, body),
});
