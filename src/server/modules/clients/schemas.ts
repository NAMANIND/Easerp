import { z } from "zod";
import { pageQuery } from "../../http/pagination";
import { MAX_FIRMS } from "@/shared/firms";

export const listClientsQuery = pageQuery.extend({ q: z.string().optional() });
export const updateClientBody = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  maxFirms: z.number().int().min(1).max(MAX_FIRMS).optional(),
}).strict();
