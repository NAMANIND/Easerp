import { route } from "@/server/http/route";
import { voidBody } from "@/server/modules/money/schemas";
import { voidPayable } from "@/server/modules/money/payables.service";

/** POST /api/v1/payables/:id/void { reason } — only when it has no live payments. */
export const POST = route({
  auth: "tenant", idempotent: true,
  permission: "money:void",
  body: voidBody,
  handler: ({ ctx, body, params }) => voidPayable(ctx, params.id!, body.reason),
});
