import { z } from "zod";

export const password = z.string().min(8, "At least 8 characters").max(128);

export const adminLoginBody = z.object({ email: z.string().email(), password: z.string().min(1) });

/** Staff can sign in with email or phone. */
export const tenantLoginBody = z.object({
  identifier: z.string().min(3),
  password: z.string().min(1),
});

export const acceptInviteBody = z.object({
  token: z.string().min(10),
  name: z.string().min(1).max(100),
  password,
});

export const switchOrgBody = z.object({ orgId: z.string().min(1) });
