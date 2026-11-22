import { Created, route } from "@/server/http/route";
import { addFirmMember } from "@/server/modules/firms/service";
import { addFirmMemberBody } from "@/server/modules/firms/schemas";

/** POST /api/v1/firms/:id/members { userId, roleId } — add a person from another of your firms to this one. */
export const POST = route({ auth: "tenant", body: addFirmMemberBody, handler: async ({ ctx, params, body }) => new Created(await addFirmMember(ctx, params.id!, body)) });
