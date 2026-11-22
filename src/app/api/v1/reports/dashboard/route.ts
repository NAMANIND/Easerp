import { z } from "zod";
import { route } from "@/server/http/route";
import { dashboardSeries } from "@/server/modules/dashboard/service";

const query = z.object({
  range: z.enum(["7d", "30d", "90d", "12m"]).default("30d"),
  /** The user's today (YYYY-MM-DD), so the chart ends on their calendar day. */
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

/** GET /api/v1/reports/dashboard?range=7d|30d|90d|12m&to= — chart data for the dashboard. Blocks appear only for modules you may see. */
export const GET = route({
  auth: "tenant",
  query,
  handler: ({ ctx, query }) => dashboardSeries(ctx, query.range, query.to ?? new Date().toISOString().slice(0, 10)),
});
