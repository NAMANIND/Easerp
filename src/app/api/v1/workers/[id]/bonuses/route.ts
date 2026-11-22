import { Created, route } from "@/server/http/route";
import { addBonus } from "@/server/modules/payroll/ledger.service";
import { bonusBody } from "@/server/modules/payroll/schemas";

/** POST /api/v1/workers/:id/bonuses { amount, bonusKind, date?, note? } — paid out later with the wages. */
export const POST = route({
  auth: "tenant",
  permission: "payroll:pay",
  body: bonusBody,
  handler: async ({ ctx, params, body }) => new Created(await addBonus(ctx, params.id!, body)),
});
