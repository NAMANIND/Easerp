import { route } from "@/server/http/route";
import { getSheet } from "@/server/modules/payroll/attendance.service";
import { sheetQuery } from "@/server/modules/payroll/schemas";

/** GET /api/v1/attendance/sheet?siteId=&month=YYYY-MM — the monthly muster grid. */
export const GET = route({
  auth: "tenant",
  permission: "payroll:view",
  query: sheetQuery,
  handler: ({ ctx, query }) => getSheet(ctx, query),
});
