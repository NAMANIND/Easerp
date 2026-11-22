import { route } from "@/server/http/route";
import { getSiteDay, saveSiteDay } from "@/server/modules/payroll/attendance.service";
import { saveAttendanceBody, siteDayQuery } from "@/server/modules/payroll/schemas";

/** GET /api/v1/attendance?siteId=&date=YYYY-MM-DD — workers at the site with status, rate, yesterday and double-site info. */
export const GET = route({
  auth: "tenant",
  permission: "payroll:view",
  query: siteDayQuery,
  handler: ({ ctx, query }) => getSiteDay(ctx, query),
});

/** PUT /api/v1/attendance { siteId, date, entries: [{ workerId, status, overtimeHours?, note? }] } — bulk save, re-saving edits in place. */
export const PUT = route({
  auth: "tenant",
  permission: "payroll:attendance",
  body: saveAttendanceBody,
  handler: ({ ctx, body }) => saveSiteDay(ctx, body),
});
