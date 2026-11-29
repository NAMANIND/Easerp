import { Created, route } from "@/server/http/route";
import { createAccountBody, listAccountsQuery } from "@/server/modules/money/schemas";
import { createAccount, listAccounts } from "@/server/modules/money/accounts.service";

/** GET /api/v1/accounts?active= — cash/bank accounts with live balances. */
export const GET = route({
  auth: "tenant",
  permission: "money:view",
  query: listAccountsQuery,
  handler: ({ ctx, query }) => listAccounts(ctx, query),
});

/** POST /api/v1/accounts { name, kind: CASH|BANK|WALLET, openingBalance? } */
export const POST = route({
  auth: "tenant", idempotent: true,
  permission: "settings:edit",
  body: createAccountBody,
  handler: async ({ ctx, body }) => new Created(await createAccount(ctx, body)),
});
