import { Created, Page, route } from "@/server/http/route";
import { createContractBody, listContractsQuery } from "@/server/modules/money/schemas";
import { createContract, listContracts } from "@/server/modules/money/contracts.service";

/** GET /api/v1/contracts?status=&q= — each with received / spent / left. */
export const GET = route({
  auth: "tenant",
  permission: "money:view",
  query: listContractsQuery,
  handler: async ({ ctx, query }) => {
    const { items, nextCursor } = await listContracts(ctx, query);
    return new Page(items, nextCursor);
  },
});

/** POST /api/v1/contracts { name, customerId?, siteId? } */
export const POST = route({
  auth: "tenant", idempotent: true,
  permission: "money:add",
  body: createContractBody,
  handler: async ({ ctx, body }) => new Created(await createContract(ctx, body)),
});
