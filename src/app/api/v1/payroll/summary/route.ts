import { route } from "@/server/http/route";
import { getSummary } from "@/server/modules/payroll/reports.service";
import { summaryQuery } from "@/server/modules/payroll/schemas";

/** GET /api/v1/payroll/summary?from=&to= — per-worker days/earned/bonus/advances/paid/balance and cost per site. */
export const GET = route({
  auth: "tenant",
  permission: "payroll:view",
  query: summaryQuery,
  handler: ({ ctx, query }) => getSummary(ctx, query),
});
