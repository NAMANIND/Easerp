import { route } from "@/server/http/route";
import { getOverview } from "@/server/modules/payroll/attendance.service";
import { overviewQuery } from "@/server/modules/payroll/schemas";

/** GET /api/v1/attendance/overview?date=YYYY-MM-DD — per site: workers, marked, unmarked, wages, done. */
export const GET = route({
  auth: "tenant",
  permission: "payroll:view",
  query: overviewQuery,
  handler: ({ ctx, query }) => getOverview(ctx, query),
});
