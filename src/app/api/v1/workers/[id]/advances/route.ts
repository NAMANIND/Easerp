import { Created, route } from "@/server/http/route";
import { giveAdvance } from "@/server/modules/payroll/ledger.service";
import { advanceBody } from "@/server/modules/payroll/schemas";

/** POST /api/v1/workers/:id/advances { amount, date?, note?, accountId?, funds? } — money out + ledger advance. */
export const POST = route({
  auth: "tenant",
  idempotent: true,
  permission: "payroll:advance",
  body: advanceBody,
  handler: async ({ ctx, params, body }) => new Created(await giveAdvance(ctx, params.id!, body)),
});
