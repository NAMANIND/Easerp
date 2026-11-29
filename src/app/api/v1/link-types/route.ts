import { Created, route } from "@/server/http/route";
import { createLinkTypeBody } from "@/server/modules/money/schemas";
import { createLinkType, listLinkTypes } from "@/server/modules/money/links.service";

/** GET /api/v1/link-types */
export const GET = route({ auth: "tenant", permission: "money:view", handler: ({ ctx }) => listLinkTypes(ctx) });

/** POST /api/v1/link-types { name, tracksAmount } */
export const POST = route({
  auth: "tenant", idempotent: true,
  permission: "settings:edit",
  body: createLinkTypeBody,
  handler: async ({ ctx, body }) => new Created(await createLinkType(ctx, body)),
});
