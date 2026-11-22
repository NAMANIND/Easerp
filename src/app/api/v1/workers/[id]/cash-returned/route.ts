import { Created, route } from "@/server/http/route";
import { addCashReturned } from "@/server/modules/payroll/ledger.service";
import { cashReturnedBody } from "@/server/modules/payroll/schemas";

/** POST /api/v1/workers/:id/cash-returned { amount, date?, note? } — worker handed cash back. */
export const POST = route({
  auth: "tenant",
  idempotent: true,
  permission: "payroll:pay",
  body: cashReturnedBody,
  handler: async ({ ctx, params, body }) => new Created(await addCashReturned(ctx, params.id!, body)),
});
