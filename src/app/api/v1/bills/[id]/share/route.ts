import { route } from "@/server/http/route";
import { createBillShare } from "@/server/modules/billing/share";

/** POST /api/v1/bills/:id/share — a signed link (30 days) to view and download the bill without logging in. */
export const POST = route({
  auth: "tenant",
  permission: "billing:view",
  handler: ({ ctx, params, req }) => createBillShare(ctx, params.id!, req.nextUrl.origin),
});
