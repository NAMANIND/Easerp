import { Created, Page, route } from "@/server/http/route";
import { createWorkerBody, listWorkersQuery } from "@/server/modules/payroll/schemas";
import { createWorker, listWorkers } from "@/server/modules/payroll/workers.service";

/** GET /api/v1/workers?q=&filter=all|to_pay|owes_advance|weekly|daily|monthly|left&siteId= — each row has balance, upcoming, toPayNow. */
export const GET = route({
  auth: "tenant",
  permission: "payroll:view",
  query: listWorkersQuery,
  handler: async ({ ctx, query }) => {
    const { items, nextCursor } = await listWorkers(ctx, query);
    return new Page(items, nextCursor);
  },
});

/** POST /api/v1/workers { name, phone?, sites: [{ siteId, cycle, ratePerDay }] } */
export const POST = route({
  auth: "tenant", idempotent: true,
  permission: "payroll:rates",
  body: createWorkerBody,
  handler: async ({ ctx, body }) => new Created(await createWorker(ctx, body)),
});
