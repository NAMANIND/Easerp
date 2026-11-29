import { z } from "zod";
import { password } from "../auth/schemas";
import { pageQuery } from "../../http/pagination";
import { PERMISSIONS } from "../../permissions";

export const createSiteBody = z.object({ name: z.string().min(1).max(100), address: z.string().max(300).optional() });
export const updateSiteBody = createSiteBody.partial().extend({ active: z.boolean().optional() });
export const listSitesQuery = pageQuery.extend({ active: z.enum(["true", "false"]).optional() });

export const createRoleBody = z.object({
  name: z.string().min(2).max(50),
  permissions: z.array(z.enum(PERMISSIONS)).min(1),
});
export const updateRoleBody = createRoleBody.partial();

export const updateMemberBody = z.object({
  roleId: z.string().optional(),
  status: z.enum(["ACTIVE", "DISABLED"]).optional(),
  siteIds: z.array(z.string()).optional(),
  /** true = this person gets exactly `customPermissions` instead of the role's template; false = back to the role. */
  customAccess: z.boolean().optional(),
  customPermissions: z.array(z.enum(PERMISSIONS)).optional(),
});

export const createInviteBody = z
  .object({
    email: z.string().email().optional(), phone: z.string().min(8).max(20).optional(), roleId: z.string(),
    /** With a password (and name) the login is created right now and no link is made. Without, an invite link is made. */
    name: z.string().min(1).max(100).optional(), password: password.optional(),
  })
  .refine((b) => b.email || b.phone, "Give an email or a phone")
  .refine((b) => !b.password || !!b.name?.trim(), { message: "Enter their name", path: ["name"] });

/** A new password for a team member who forgot theirs. */
export const resetMemberPasswordBody = z.object({ password });
