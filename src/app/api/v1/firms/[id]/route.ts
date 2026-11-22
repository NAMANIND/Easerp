import { route } from "@/server/http/route";
import { renameFirm } from "@/server/modules/firms/service";
import { renameFirmBody } from "@/server/modules/firms/schemas";

/** PATCH /api/v1/firms/:id { name } — rename a firm. */
export const PATCH = route({ auth: "tenant", body: renameFirmBody, handler: ({ ctx, params, body }) => renameFirm(ctx, params.id!, body) });
