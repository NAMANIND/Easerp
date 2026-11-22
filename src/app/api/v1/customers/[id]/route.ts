import { route } from "@/server/http/route";
import { getCustomer, updateCustomer } from "@/server/modules/billing/customers";
import { updateCustomerBody } from "@/server/modules/billing/schemas";

/** GET /api/v1/customers/:id — profile with balance, credit, aging and document counts. */
export const GET = route({ auth: "tenant", permission: "billing:view", handler: ({ ctx, params }) => getCustomer(ctx, params.id!) });

/** PATCH /api/v1/customers/:id */
export const PATCH = route({
  auth: "tenant",
  permission: "billing:challan",
  body: updateCustomerBody,
  handler: ({ ctx, body, params }) => updateCustomer(ctx, params.id!, body),
});
