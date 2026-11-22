import { z } from "zod";

export const createFirmBody = z.object({ name: z.string().trim().min(2, "Give the firm a name").max(120) }).strict();
export const renameFirmBody = z.object({ name: z.string().trim().min(2).max(120) }).strict();
export const addFirmMemberBody = z.object({ userId: z.string().min(1), roleId: z.string().min(1) }).strict();
export const updateFirmMemberBody = z.object({ roleId: z.string().optional(), status: z.enum(["ACTIVE", "DISABLED"]).optional() }).strict()
  .refine((b) => b.roleId || b.status, "Nothing to change");
export const inviteToFirmBody = z
  .object({ email: z.string().email().optional(), phone: z.string().min(8).max(20).optional(), roleId: z.string().min(1) })
  .refine((b) => b.email || b.phone, "Give an email or a phone");
