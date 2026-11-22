import { route } from "@/server/http/route";
import { getStatement } from "@/server/modules/payroll/ledger.service";
import { ledgerQuery } from "@/server/modules/payroll/schemas";

/** GET /api/v1/workers/:id/ledger?from=&to=&type= — statement with running balance + summary { balance, upcoming, toPayNow, suggested }. */
export const GET = route({
  auth: "tenant",
  permission: "payroll:view",
  query: ledgerQuery,
  handler: ({ ctx, params, query }) => getStatement(ctx, params.id!, query),
});
