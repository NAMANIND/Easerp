import { Created, route } from "@/server/http/route";
import { addBonus } from "@/server/modules/payroll/ledger.service";
import { bonusBody } from "@/server/modules/payroll/schemas";

/** POST /api/v1/workers/:id/bonuses { amount, bonusKind, date?, note?, payNow?, accountId?, funds?, payMode? } — paid out later with the wages, or now with payNow (also creates a payout and slip). */
export const POST = route({
  auth: "tenant",
  idempotent: true,
  permission: "payroll:pay",
  body: bonusBody,
  handler: async ({ ctx, params, body }) => new Created(await addBonus(ctx, params.id!, body)),
});
