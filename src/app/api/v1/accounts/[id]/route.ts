import { route } from "@/server/http/route";
import { updateAccountBody } from "@/server/modules/money/schemas";
import { updateAccount } from "@/server/modules/money/accounts.service";

/** PATCH /api/v1/accounts/:id { name?, active?, openingBalance? } */
export const PATCH = route({
  auth: "tenant",
  permission: "settings:edit",
  body: updateAccountBody,
  handler: ({ ctx, body, params }) => updateAccount(ctx, params.id!, body),
});
