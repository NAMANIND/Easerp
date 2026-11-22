import { route } from "@/server/http/route";
import { lastRates } from "@/server/modules/billing/customers";

/** GET /api/v1/customers/:id/last-rates — last rate used per item for this customer (to prefill challans). */
export const GET = route({ auth: "tenant", permission: "billing:view", handler: ({ ctx, params }) => lastRates(ctx, params.id!) });
