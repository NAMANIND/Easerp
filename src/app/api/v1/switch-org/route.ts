import { route } from "@/server/http/route";
import { switchOrgBody } from "@/server/modules/auth/schemas";
import { switchOrg } from "@/server/modules/core/service";

/** POST /api/v1/switch-org { orgId } */
export const POST = route({ auth: "tenant", body: switchOrgBody, handler: ({ ctx, body }) => switchOrg(ctx, body.orgId) });
