import { z } from "zod";
import { password } from "../auth/schemas";

export const createAdminBody = z.object({ name: z.string().min(1).max(100), email: z.string().email(), password });
export const updateAdminBody = z.object({ active: z.boolean() });
