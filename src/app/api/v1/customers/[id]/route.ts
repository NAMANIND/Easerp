import { route } from "@/server/http/route";
import { deleteCustomer, getCustomer, updateCustomer } from "@/server/modules/billing/customers";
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

/** DELETE /api/v1/customers/:id — only a customer with no records at all; otherwise archive (PATCH active=false). */
export const DELETE = route({ auth: "tenant", permission: "billing:void", handler: ({ ctx, params }) => deleteCustomer(ctx, params.id!) });
