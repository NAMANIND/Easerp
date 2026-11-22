import { route } from "@/server/http/route";
import { firmTeam } from "@/server/modules/firms/service";

/** GET /api/v1/firms/:id/team — a firm's people, pending invites and roles (primary firm's Owner only). */
export const GET = route({ auth: "tenant", handler: ({ ctx, params }) => firmTeam(ctx, params.id!) });
