import { route } from "@/server/http/route";
import { agingReport } from "@/server/modules/billing/reports";

/** GET /api/v1/billing/aging — not due / 1-15 / 16-30 / 30+ days, totals and per customer. */
export const GET = route({ auth: "tenant", permission: "billing:view", handler: ({ ctx }) => agingReport(ctx) });
