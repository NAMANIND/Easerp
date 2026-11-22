import { z } from "zod";
import { pageQuery } from "../../http/pagination";

export const listAuditQuery = pageQuery.extend({
  orgId: z.string().optional(),
  action: z.string().optional(),
  entityType: z.string().optional(),
});
