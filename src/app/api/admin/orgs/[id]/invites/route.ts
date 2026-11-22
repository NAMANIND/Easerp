import { z } from "zod";
import { Created, route } from "@/server/http/route";
import { resendOwnerInvite } from "@/server/modules/orgs/service";

const body = z
  .object({ email: z.string().email().optional(), phone: z.string().min(8).max(20).optional() })
  .refine((b) => b.email || b.phone, "Give an email or a phone");

/** POST /api/admin/orgs/:id/invites — issue a new Owner invite link (shown once). */
export const POST = route({
  auth: "admin",
  body,
  handler: async ({ ctx, body, params }) => new Created(await resendOwnerInvite(ctx, params.id!, body)),
});
