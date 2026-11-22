import { route } from "@/server/http/route";
import { moneyReportQuery } from "@/server/modules/money/schemas";
import { moneyReport } from "@/server/modules/money/report.service";

/** GET /api/v1/money/report?from=&to= — in/out/net, spending by category/site/payee, contracts, funds, untraced, payables (default: this month). */
export const GET = route({
  auth: "tenant",
  permission: "money:view",
  query: moneyReportQuery,
  handler: ({ ctx, query }) => moneyReport(ctx, query),
});
