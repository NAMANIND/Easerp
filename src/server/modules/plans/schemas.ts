import { z } from "zod";

const moduleKey = z.enum(["PAYROLL", "BILLING", "MONEY", "REPORTS"]);

export const createPlanBody = z.object({
  code: z.string().min(2).max(30).regex(/^[a-z0-9-]+$/),
  name: z.string().min(2).max(60),
  maxUsers: z.number().int().positive().nullable().optional(),
  maxSites: z.number().int().positive().nullable().optional(),
  modules: z.array(moduleKey).min(1),
  note: z.string().max(300).nullable().optional(),
});
export const updatePlanBody = createPlanBody.omit({ code: true }).extend({ active: z.boolean() }).partial();
