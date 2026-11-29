import { route } from "@/server/http/route";
import { voidEntry } from "@/server/modules/payroll/ledger.service";
import { voidBody } from "@/server/modules/payroll/schemas";

/** POST /api/v1/payroll/ledger/:id/void { reason } — voids an advance/payout/bonus/correction (and its money row). */
export const POST = route({
  auth: "tenant", idempotent: true,
  permission: "payroll:void",
  body: voidBody,
  handler: ({ ctx, params, body }) => voidEntry(ctx, params.id!, body.reason),
});
