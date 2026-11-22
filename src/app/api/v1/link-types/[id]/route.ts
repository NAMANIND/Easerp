import { route } from "@/server/http/route";
import { updateLinkTypeBody } from "@/server/modules/money/schemas";
import { updateLinkType } from "@/server/modules/money/links.service";

/** PATCH /api/v1/link-types/:id { name?, active?, tracksAmount? } — built-in types are protected. */
export const PATCH = route({
  auth: "tenant",
  permission: "settings:edit",
  body: updateLinkTypeBody,
  handler: ({ ctx, body, params }) => updateLinkType(ctx, params.id!, body),
});
