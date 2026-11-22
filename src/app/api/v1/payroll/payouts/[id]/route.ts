import { route } from "@/server/http/route";
import { getPayoutSlip } from "@/server/modules/payroll/ledger.service";

/** GET /api/v1/payroll/payouts/:id — the pay slip: lines since the previous payout, balance before, paid, balance after. */
export const GET = route({ auth: "tenant", permission: "payroll:view", handler: ({ ctx, params }) => getPayoutSlip(ctx, params.id!) });
