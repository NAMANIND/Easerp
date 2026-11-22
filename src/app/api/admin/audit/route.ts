import { Page, route } from "@/server/http/route";
import { listAuditQuery } from "@/server/modules/platform-audit/schemas";
import { listAudit } from "@/server/modules/platform-audit/service";

/** GET /api/admin/audit?orgId=&action=&entityType= */
export const GET = route({
  auth: "admin",
  query: listAuditQuery,
  handler: async ({ query }) => {
    const { items, nextCursor } = await listAudit(query);
    return new Page(items, nextCursor);
  },
});
