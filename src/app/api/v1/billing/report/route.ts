import { route } from "@/server/http/route";
import { billingReport } from "@/server/modules/billing/reports";
import { reportQuery } from "@/server/modules/billing/schemas";

/** GET /api/v1/billing/report?from=&to= — sales, GST split, collected, ageing, by customer, top items. */
export const GET = route({ auth: "tenant", permission: "billing:view", query: reportQuery, handler: ({ ctx, query }) => billingReport(ctx, query) });
