import { route } from "@/server/http/route";
import { getWorkerMonth } from "@/server/modules/payroll/attendance.service";
import { monthQuery } from "@/server/modules/payroll/schemas";

/** GET /api/v1/workers/:id/attendance?month=YYYY-MM — the worker's marked days across sites, assigned sites and last payout date. */
export const GET = route({
  auth: "tenant",
  permission: "payroll:view",
  query: monthQuery,
  handler: ({ ctx, params, query }) => getWorkerMonth(ctx, params.id!, query),
});
