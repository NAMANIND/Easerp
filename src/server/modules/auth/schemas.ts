import { z } from "zod";

export const password = z.string().min(8, "At least 8 characters").max(128);

/** `code` is the 6-digit authenticator code or a backup code; only needed when two-step sign-in is on. */
export const adminLoginBody = z.object({ email: z.string().email(), password: z.string().min(1), code: z.string().max(32).optional() });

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

export const changePasswordBody = z.object({ currentPassword: z.string().min(1, "Enter your current password"), newPassword: password });
