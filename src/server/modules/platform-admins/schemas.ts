import { z } from "zod";
import { password } from "../auth/schemas";

export const createAdminBody = z.object({ name: z.string().min(1).max(100), email: z.string().email(), password });
export const updateAdminBody = z.object({ active: z.boolean() });
export const setAdminPasswordBody = z.object({ password });
/** A 6-digit authenticator code, or (for sign-in and turning off) a backup code. */
export const mfaCodeBody = z.object({ code: z.string().min(6).max(32) });
export const changeOwnPasswordBody = z.object({ currentPassword: z.string().min(1, "Enter your current password"), newPassword: password });
export const mfaDisableBody = z.object({ password: z.string().min(1), code: z.string().min(6).max(32) });
