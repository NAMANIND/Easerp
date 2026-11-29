import { Created, Page, route } from "@/server/http/route";
import { createCustomer, listCustomers } from "@/server/modules/billing/customers";
import { createCustomerBody, listCustomersQuery } from "@/server/modules/billing/schemas";

/** GET /api/v1/customers?q=&filter=dues|overdue|unbilled&active= — each row carries balance, overdue and unbilled totals. */
export const GET = route({
  auth: "tenant",
  permission: "billing:view",
  query: listCustomersQuery,
  handler: async ({ ctx, query }) => {
    const { items, nextCursor } = await listCustomers(ctx, query);
    return new Page(items, nextCursor);
  },
});

/** POST /api/v1/customers — GSTIN is validated; state and PAN are read from it. */
export const POST = route({
  auth: "tenant", idempotent: true,
  permission: "billing:challan",
  body: createCustomerBody,
  handler: async ({ ctx, body }) => new Created(await createCustomer(ctx, body)),
});
