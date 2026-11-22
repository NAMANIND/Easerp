import { route } from "@/server/http/route";
import { updateClientBody } from "@/server/modules/clients/schemas";
import { getClient, updateClient } from "@/server/modules/clients/service";

/** GET /api/admin/clients/:id */
export const GET = route({ auth: "admin", handler: ({ params }) => getClient(params.id!) });

/** PATCH /api/admin/clients/:id { name?, maxFirms? } — rename, or set how many firms it may have (1 to 3). */
export const PATCH = route({ auth: "admin", body: updateClientBody, handler: ({ ctx, params, body }) => updateClient(ctx, params.id!, body) });
