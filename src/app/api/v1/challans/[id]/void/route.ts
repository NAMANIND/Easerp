import { route } from "@/server/http/route";
import { voidChallan } from "@/server/modules/billing/challans";
import { voidBody } from "@/server/modules/billing/schemas";

/** POST /api/v1/challans/:id/void { reason } — not allowed while the challan is on an active bill. */
export const POST = route({
  auth: "tenant", idempotent: true,
  permission: "billing:void",
  body: voidBody,
  handler: ({ ctx, body, params }) => voidChallan(ctx, params.id!, body.reason),
});
