import { route } from "@/server/http/route";
import { customerStatement } from "@/server/modules/billing/customers";
import { statementQuery } from "@/server/modules/billing/schemas";

/** GET /api/v1/customers/:id/statement?from= — ledger with running balance, documents with paid/overdue status, aging. */
export const GET = route({
  auth: "tenant",
  permission: "billing:view",
  query: statementQuery,
  handler: ({ ctx, query, params }) => customerStatement(ctx, params.id!, query),
});
