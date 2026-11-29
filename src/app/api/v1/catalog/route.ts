import { Created, Page, route } from "@/server/http/route";
import { createCatalogItem, listCatalog } from "@/server/modules/billing/catalog";
import { createCatalogBody, listCatalogQuery } from "@/server/modules/billing/schemas";

/** GET /api/v1/catalog?q=&active= — item catalog (HSN, GST rate, default rate). */
export const GET = route({
  auth: "tenant",
  permission: "billing:view",
  query: listCatalogQuery,
  handler: async ({ ctx, query }) => {
    const { items, nextCursor } = await listCatalog(ctx, query);
    return new Page(items, nextCursor);
  },
});

/** POST /api/v1/catalog */
export const POST = route({
  auth: "tenant", idempotent: true,
  permission: "billing:bill",
  body: createCatalogBody,
  handler: async ({ ctx, body }) => new Created(await createCatalogItem(ctx, body)),
});
