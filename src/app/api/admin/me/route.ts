import { route } from "@/server/http/route";

/** GET /api/admin/me — who is signed in. */
export const GET = route({
  auth: "admin",
  handler: async ({ ctx }) => ({ id: ctx.user.id, name: ctx.user.name, email: ctx.user.email, adminId: ctx.adminId }),
});
