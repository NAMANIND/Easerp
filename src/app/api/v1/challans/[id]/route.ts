import { route } from "@/server/http/route";
import { getChallan } from "@/server/modules/billing/challans";

/** GET /api/v1/challans/:id — with items and the bill it is on (if any). */
export const GET = route({ auth: "tenant", permission: "billing:view", handler: ({ ctx, params }) => getChallan(ctx, params.id!) });
