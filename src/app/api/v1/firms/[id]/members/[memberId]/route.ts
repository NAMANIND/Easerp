import { route } from "@/server/http/route";
import { updateFirmMember } from "@/server/modules/firms/service";
import { updateFirmMemberBody } from "@/server/modules/firms/schemas";

/** PATCH /api/v1/firms/:id/members/:memberId { roleId?, status? } — change a person's role or turn their access on/off in that firm. */
export const PATCH = route({ auth: "tenant", body: updateFirmMemberBody, handler: ({ ctx, params, body }) => updateFirmMember(ctx, params.id!, params.memberId!, body) });
