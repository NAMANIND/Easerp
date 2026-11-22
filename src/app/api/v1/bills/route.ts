import { Created, Page, route } from "@/server/http/route";
import { createBill, listBills } from "@/server/modules/billing/bills";
import { createBillBody, listBillsQuery } from "@/server/modules/billing/schemas";

/** GET /api/v1/bills?customerId=&status=&q=&from=&to= */
export const GET = route({
  auth: "tenant",
  permission: "billing:view",
  query: listBillsQuery,
  handler: async ({ ctx, query }) => {
    const { items, nextCursor } = await listBills(ctx, query);
    return new Page(items, nextCursor);
  },
});

/** POST /api/v1/bills — from challanIds and/or explicit items; GST invoice (CGST+SGST or IGST) or simple bill. */
export const POST = route({
  auth: "tenant",
  idempotent: true,
  permission: "billing:bill",
  body: createBillBody,
  handler: async ({ ctx, body }) => new Created(await createBill(ctx, body)),
});
