import { route } from "@/server/http/route";
import { voidBill } from "@/server/modules/billing/bills";
import { voidBody } from "@/server/modules/billing/schemas";

/** POST /api/v1/bills/:id/void { reason } — challans on it return to Open. */
export const POST = route({
  auth: "tenant", idempotent: true,
  permission: "billing:void",
  body: voidBody,
  handler: ({ ctx, body, params }) => voidBill(ctx, params.id!, body.reason),
});
