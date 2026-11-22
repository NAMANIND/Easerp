import { Created, route } from "@/server/http/route";
import { addCorrection } from "@/server/modules/payroll/ledger.service";
import { correctionBody } from "@/server/modules/payroll/schemas";

/** POST /api/v1/workers/:id/corrections { amount (signed paise), reason, date? } */
export const POST = route({
  auth: "tenant",
  idempotent: true,
  permission: "payroll:pay",
  body: correctionBody,
  handler: async ({ ctx, params, body }) => new Created(await addCorrection(ctx, params.id!, body)),
});
