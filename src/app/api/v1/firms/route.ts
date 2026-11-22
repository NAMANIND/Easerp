import { Created, route } from "@/server/http/route";
import { createFirm, listFirms } from "@/server/modules/firms/service";
import { createFirmBody } from "@/server/modules/firms/schemas";

/** GET /api/v1/firms — this client's firms (all of them for the primary firm's owner; otherwise the ones you belong to), plus the cap. */
export const GET = route({ auth: "tenant", handler: ({ ctx }) => listFirms(ctx) });

/** POST /api/v1/firms { name } — add another firm (primary firm's Owner only, up to the cap of 3). You become its Owner. */
export const POST = route({ auth: "tenant", idempotent: true, body: createFirmBody, handler: async ({ ctx, body }) => new Created(await createFirm(ctx, body)) });
