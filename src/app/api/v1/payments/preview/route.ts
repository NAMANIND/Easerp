import { route } from "@/server/http/route";
import { previewPayment } from "@/server/modules/billing/payments";
import { previewPaymentBody } from "@/server/modules/billing/schemas";

/** POST /api/v1/payments/preview { customerId, amount, apply } — what the payment would clear; records nothing. */
export const POST = route({ auth: "tenant", permission: "billing:payment", body: previewPaymentBody, handler: ({ ctx, body }) => previewPayment(ctx, body) });
