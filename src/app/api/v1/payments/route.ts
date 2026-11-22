import { Created, Page, route } from "@/server/http/route";
import { createPayment, listPayments } from "@/server/modules/billing/payments";
import { createPaymentBody, listPaymentsQuery } from "@/server/modules/billing/schemas";

/** GET /api/v1/payments?customerId=&from=&to= */
export const GET = route({
  auth: "tenant",
  permission: "billing:view",
  query: listPaymentsQuery,
  handler: async ({ ctx, query }) => {
    const { items, nextCursor } = await listPayments(ctx, query);
    return new Page(items, nextCursor);
  },
});

/** POST /api/v1/payments — apply {mode:"oldest"} or {mode:"bill",billId}; creates a Fund; leftover is advance credit. */
export const POST = route({
  auth: "tenant",
  idempotent: true,
  permission: "billing:payment",
  body: createPaymentBody,
  handler: async ({ ctx, body }) => new Created(await createPayment(ctx, body)),
});
