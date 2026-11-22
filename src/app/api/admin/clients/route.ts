import { Page, route } from "@/server/http/route";
import { listClientsQuery } from "@/server/modules/clients/schemas";
import { listClients } from "@/server/modules/clients/service";

/** GET /api/admin/clients?q= — clients with their firms (a client owns up to 3 firms). */
export const GET = route({
  auth: "admin",
  query: listClientsQuery,
  handler: async ({ query }) => {
    const { items, nextCursor } = await listClients(query);
    return new Page(items, nextCursor);
  },
});
