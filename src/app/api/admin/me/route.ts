import { route } from "@/server/http/route";
import { myMfaState } from "@/server/modules/platform-admins/mfa.service";

/** GET /api/admin/me — who is signed in, and whether two-step sign-in is on. */
export const GET = route({
  auth: "admin",
  handler: async ({ ctx }) => ({ id: ctx.user.id, name: ctx.user.name, email: ctx.user.email, adminId: ctx.adminId, ...(await myMfaState(ctx.adminId)) }),
});
