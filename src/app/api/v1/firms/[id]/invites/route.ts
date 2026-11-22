import { Created, route } from "@/server/http/route";
import { inviteToFirm } from "@/server/modules/firms/service";
import { inviteToFirmBody } from "@/server/modules/firms/schemas";

/** POST /api/v1/firms/:id/invites { email|phone, roleId } — invite someone new to that firm (link shown once). */
export const POST = route({ auth: "tenant", body: inviteToFirmBody, handler: async ({ ctx, params, body }) => new Created(await inviteToFirm(ctx, params.id!, body)) });
