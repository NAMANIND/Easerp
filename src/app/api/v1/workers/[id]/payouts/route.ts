import { Created, route } from "@/server/http/route";
import { listPayouts, payOut } from "@/server/modules/payroll/ledger.service";
import { payoutBody } from "@/server/modules/payroll/schemas";

/** GET /api/v1/workers/:id/payouts — pay slips, newest first. */
export const GET = route({ auth: "tenant", permission: "payroll:view", handler: ({ ctx, params }) => listPayouts(ctx, params.id!) });

/** POST /api/v1/workers/:id/payouts { mode: due|full|custom, amount? (custom), payMode?, date?, note?, accountId?, funds? } — pays wages, returns the slip. */
export const POST = route({
  auth: "tenant",
  idempotent: true,
  permission: "payroll:pay",
  body: payoutBody,
  handler: async ({ ctx, params, body }) => new Created(await payOut(ctx, params.id!, body)),
});
