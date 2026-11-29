import { route } from "@/server/http/route";
import { voidPayment } from "@/server/modules/billing/payments";
import { voidBody } from "@/server/modules/billing/schemas";

/** POST /api/v1/payments/:id/void { reason } — also voids its money-in and fund links. */
export const POST = route({
  auth: "tenant", idempotent: true,
  permission: "billing:void",
  body: voidBody,
  handler: ({ ctx, body, params }) => voidPayment(ctx, params.id!, body.reason),
});
