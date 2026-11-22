import { route } from "@/server/http/route";
import { summaryReport } from "@/server/modules/billing/reports";
import { summaryQuery } from "@/server/modules/billing/schemas";

/** GET /api/v1/billing/summary?from=&to= — sales, collected, outstanding, overdue, unbilled challans (default: this month). */
export const GET = route({
  auth: "tenant",
  permission: "billing:view",
  query: summaryQuery,
  handler: ({ ctx, query }) => summaryReport(ctx, query),
});
