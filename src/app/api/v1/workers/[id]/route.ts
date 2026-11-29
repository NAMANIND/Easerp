import { route } from "@/server/http/route";
import { updateWorkerBody } from "@/server/modules/payroll/schemas";
import { deleteWorker, getWorker, updateWorker } from "@/server/modules/payroll/workers.service";

/** GET /api/v1/workers/:id — profile, sites with today's rate, balance, upcoming, toPayNow, advancesSinceLastPayout. */
export const GET = route({ auth: "tenant", permission: "payroll:view", handler: ({ ctx, params }) => getWorker(ctx, params.id!) });

/** PATCH /api/v1/workers/:id { name?, phone?, ..., left?: boolean } — left=true marks Left (warns if balance is not zero). */
export const PATCH = route({
  auth: "tenant",
  permission: "payroll:rates",
  body: updateWorkerBody,
  handler: ({ ctx, params, body }) => updateWorker(ctx, params.id!, body),
});

/** DELETE /api/v1/workers/:id — only a worker with no attendance or pay records; otherwise mark them Left. */
export const DELETE = route({ auth: "tenant", permission: "payroll:rates", handler: ({ ctx, params }) => deleteWorker(ctx, params.id!) });
