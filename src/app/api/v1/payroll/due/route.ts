import { route } from "@/server/http/route";
import { getDue } from "@/server/modules/payroll/reports.service";

/** GET /api/v1/payroll/due — { totalToPay, advancesOut, workers[] } for the "Payments due" list. */
export const GET = route({ auth: "tenant", permission: "payroll:view", handler: ({ ctx }) => getDue(ctx) });
