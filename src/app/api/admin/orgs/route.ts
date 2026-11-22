import { Created, Page, route } from "@/server/http/route";
import { createOrgBody, listOrgsQuery } from "@/server/modules/orgs/schemas";
import { createOrg, listOrgs } from "@/server/modules/orgs/service";

/** GET /api/admin/orgs?q=&status=&planId=&limit=&cursor= */
export const GET = route({
  auth: "admin",
  query: listOrgsQuery,
  handler: async ({ query }) => {
    const { items, nextCursor } = await listOrgs(query);
    return new Page(items, nextCursor);
  },
});

/** POST /api/admin/orgs — create an organization, seed its defaults and invite its first Owner. */
export const POST = route({
  auth: "admin",
  body: createOrgBody,
  handler: async ({ ctx, body }) => new Created(await createOrg(ctx, body)),
});
