import { route } from "@/server/http/route";
import { clientMeta } from "@/server/http/request";
import { adminLoginBody } from "@/server/modules/auth/schemas";
import { adminLogin } from "@/server/modules/auth/service";

/** POST /api/admin/auth/login — platform staff sign in. */
export const POST = route({
  auth: "public",
  body: adminLoginBody,
  handler: ({ body, req }) => adminLogin(body.email, body.password, body.code, clientMeta(req)),
});
