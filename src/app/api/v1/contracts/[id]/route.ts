import { route } from "@/server/http/route";
import { updateContractBody } from "@/server/modules/money/schemas";
import { getContract, updateContract } from "@/server/modules/money/contracts.service";

/** GET /api/v1/contracts/:id — the contract page: funds, received/spent/left, spent by category, expenses. */
export const GET = route({ auth: "tenant", permission: "money:view", handler: ({ ctx, params }) => getContract(ctx, params.id!) });

/** PATCH /api/v1/contracts/:id { name?, status?, customerId?, siteId? } */
export const PATCH = route({
  auth: "tenant",
  permission: "money:add",
  body: updateContractBody,
  handler: ({ ctx, body, params }) => updateContract(ctx, params.id!, body),
});
