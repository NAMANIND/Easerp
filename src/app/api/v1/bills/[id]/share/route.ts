import { publicOrigin } from "@/server/http/request";
import { route } from "@/server/http/route";
import { createBillShare } from "@/server/modules/billing/share";

/** A PDF-free call, but the database may be far away: allow time. */
export const maxDuration = 30;

/** POST /api/v1/bills/:id/share — a signed link (30 days) to view and download the bill without logging in. */
export const POST = route({
  auth: "tenant",
  permission: "billing:view",
  handler: ({ ctx, params, req }) => createBillShare(ctx, params.id!, publicOrigin(req)),
});
