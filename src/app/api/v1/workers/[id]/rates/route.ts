import { Created, route } from "@/server/http/route";
import { addRateBody } from "@/server/modules/payroll/schemas";
import { addRate, listRates } from "@/server/modules/payroll/workers.service";

/** GET /api/v1/workers/:id/rates — rate history across sites, newest first. */
export const GET = route({ auth: "tenant", permission: "payroll:view", handler: ({ ctx, params }) => listRates(ctx, params.id!) });

/** POST /api/v1/workers/:id/rates { siteId, ratePerDay, effectiveFrom } — past days keep their frozen rate. */
export const POST = route({
  auth: "tenant", idempotent: true,
  permission: "payroll:rates",
  body: addRateBody,
  handler: async ({ ctx, params, body }) => new Created(await addRate(ctx, params.id!, body)),
});
