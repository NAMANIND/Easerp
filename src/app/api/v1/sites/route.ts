import { Created, Page, route } from "@/server/http/route";
import { createSiteBody, listSitesQuery } from "@/server/modules/core/schemas";
import { createSite, listSites } from "@/server/modules/core/service";

/** GET /api/v1/sites?active= */
export const GET = route({
  auth: "tenant",
  query: listSitesQuery,
  handler: async ({ ctx, query }) => {
    const { items, nextCursor } = await listSites(ctx, query);
    return new Page(items, nextCursor);
  },
});

/** POST /api/v1/sites */
export const POST = route({
  auth: "tenant", idempotent: true,
  permission: "settings:edit",
  body: createSiteBody,
  handler: async ({ ctx, body }) => new Created(await createSite(ctx, body)),
});
