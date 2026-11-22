import { route } from "@/server/http/route";
import { getBill, updateBill } from "@/server/modules/billing/bills";
import { updateBillBody } from "@/server/modules/billing/schemas";

/** GET /api/v1/bills/:id — items, challans, payment status, HSN summary and amount in words. */
export const GET = route({ auth: "tenant", permission: "billing:view", handler: ({ ctx, params }) => getBill(ctx, params.id!) });

/** PATCH /api/v1/bills/:id — edit any field of an ACTIVE bill; totals are recalculated. */
export const PATCH = route({
  auth: "tenant",
  permission: "billing:bill",
  body: updateBillBody,
  handler: ({ ctx, body, params }) => updateBill(ctx, params.id!, body),
});
