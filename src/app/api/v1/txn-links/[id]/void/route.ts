import { route } from "@/server/http/route";
import { voidLinkBody } from "@/server/modules/money/schemas";
import { voidLink } from "@/server/modules/money/links.service";

/** POST /api/v1/txn-links/:id/void { reason? } */
export const POST = route({
  auth: "tenant", idempotent: true,
  permission: "money:link",
  body: voidLinkBody,
  handler: ({ ctx, body, params }) => voidLink(ctx, params.id!, body.reason),
});
