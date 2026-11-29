import { Created, route } from "@/server/http/route";
import { createLinkBody, listLinksQuery } from "@/server/modules/money/schemas";
import { createLink, listLinks } from "@/server/modules/money/links.service";

/** GET /api/v1/txn-links?txnId= — every link where that transaction is parent or child. */
export const GET = route({
  auth: "tenant",
  permission: "money:view",
  query: listLinksQuery,
  handler: ({ ctx, query }) => listLinks(ctx, query.txnId),
});

/** POST /api/v1/txn-links { parentTxnId, childTxnId, linkTypeId, amount?, note? } — link now or any time later. */
export const POST = route({
  auth: "tenant", idempotent: true,
  permission: "money:link",
  body: createLinkBody,
  handler: async ({ ctx, body }) => new Created(await createLink(ctx, body)),
});
