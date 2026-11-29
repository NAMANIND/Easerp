import { route } from "@/server/http/route";
import { voidBody } from "@/server/modules/money/schemas";
import { voidTxnById } from "@/server/modules/money/txns.service";

/** POST /api/v1/txns/:id/void { reason } — voids it and its links; Payroll/Billing rows are voided in their module. */
export const POST = route({
  auth: "tenant", idempotent: true,
  permission: "money:void",
  body: voidBody,
  handler: ({ ctx, body, params }) => voidTxnById(ctx, params.id!, body.reason),
});
