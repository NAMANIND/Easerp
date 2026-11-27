import { z } from "zod";
import { pageQuery } from "../../http/pagination";
import { password } from "../auth/schemas";
import { orgSettingsPatch } from "../core/settings.schemas";

const moduleKey = z.enum(["PAYROLL", "BILLING", "MONEY", "REPORTS"]);
const slug = z.string().min(2).max(40).regex(/^[a-z0-9-]+$/, "Lowercase letters, numbers and dashes only");

export const listOrgsQuery = pageQuery.extend({
  q: z.string().optional(),
  status: z.enum(["ACTIVE", "SUSPENDED", "ARCHIVED"]).optional(),
  planId: z.string().optional(),
});

export const createOrgBody = z
  .object({
    name: z.string().min(2).max(120),
    slug: slug.optional(),
    /** Add this as another firm of an existing client (up to 3 firms). Leave out to start a new client whose primary firm this is. */
    clientId: z.string().optional(),
    planId: z.string().optional(),
    /** Defaults to the plan's modules, or all modules when there is no plan. */
    modules: z.array(moduleKey).optional(),
    profile: orgSettingsPatch.optional(),
    owner: z
      .object({
        name: z.string().min(1).max(100), email: z.string().email().optional(), phone: z.string().min(8).max(20).optional(),
        /** Give a password to create the owner's login right now (no invite link). Leave out to send an invite link instead. */
        password: password.optional(),
      })
      .refine((o) => o.email || o.phone, "Owner needs an email or a phone"),
  })
  .strict();

export const updateOrgBody = z.object({ name: z.string().min(2).max(120).optional(), planId: z.string().nullable().optional() }).strict();
export const reasonBody = z.object({ reason: z.string().min(3).max(300) });
export const setModulesBody = z.object({ modules: z.array(moduleKey) });
export const impersonateBody = z.object({ reason: z.string().min(5).max(300), readOnly: z.boolean().default(true) });
export { orgSettingsPatch };
