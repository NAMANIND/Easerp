import { route } from "@/server/http/route";
import { previewBill } from "@/server/modules/billing/bills";
import { previewBillBody } from "@/server/modules/billing/schemas";

/** POST /api/v1/bills/preview { customerId, type, items, ...options } — live totals for the edit screen; saves nothing. */
export const POST = route({ auth: "tenant", permission: "billing:bill", body: previewBillBody, handler: ({ ctx, body }) => previewBill(ctx, body) });
