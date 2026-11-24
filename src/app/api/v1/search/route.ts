import { z } from "zod";
import { route } from "@/server/http/route";
import { globalSearch } from "@/server/modules/search/service";

/** GET /api/v1/search?q= — customers, bills, workers, funds and more, limited to what the caller's role can open. */
export const GET = route({
  auth: "tenant",
  query: z.object({ q: z.string().max(80).default("") }),
  handler: async ({ ctx, query }) => globalSearch(ctx, query.q),
});
