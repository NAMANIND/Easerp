import { Created, route } from "@/server/http/route";
import { createPlanBody } from "@/server/modules/plans/schemas";
import { createPlan, listPlans } from "@/server/modules/plans/service";

/** GET /api/admin/plans */
export const GET = route({ auth: "admin", handler: () => listPlans() });

/** POST /api/admin/plans */
export const POST = route({
  auth: "admin",
  body: createPlanBody,
  handler: async ({ ctx, body }) => new Created(await createPlan(ctx, body)),
});
