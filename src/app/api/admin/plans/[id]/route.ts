import { route } from "@/server/http/route";
import { updatePlanBody } from "@/server/modules/plans/schemas";
import { updatePlan } from "@/server/modules/plans/service";

/** PATCH /api/admin/plans/:id */
export const PATCH = route({
  auth: "admin",
  body: updatePlanBody,
  handler: ({ ctx, body, params }) => updatePlan(ctx, params.id!, body),
});
