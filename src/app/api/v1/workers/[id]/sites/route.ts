import { route } from "@/server/http/route";
import { setSitesBody } from "@/server/modules/payroll/schemas";
import { listWorkerSites, setWorkerSites } from "@/server/modules/payroll/workers.service";

/** GET /api/v1/workers/:id/sites */
export const GET = route({ auth: "tenant", permission: "payroll:view", handler: ({ ctx, params }) => listWorkerSites(ctx, params.id!) });

/** PUT /api/v1/workers/:id/sites { sites: [{ siteId, cycle, active?, ratePerDay?, effectiveFrom? }] } — add/change/remove assignments. */
export const PUT = route({
  auth: "tenant",
  permission: "payroll:rates",
  body: setSitesBody,
  handler: ({ ctx, params, body }) => setWorkerSites(ctx, params.id!, body),
});
