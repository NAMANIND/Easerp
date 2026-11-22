import { route } from "@/server/http/route";
import { clientMeta } from "@/server/http/request";
import { tenantLoginBody } from "@/server/modules/auth/schemas";
import { tenantLogin } from "@/server/modules/auth/service";

/** POST /api/v1/auth/login { identifier (email or phone), password } */
export const POST = route({
  auth: "public",
  body: tenantLoginBody,
  handler: ({ body, req }) => tenantLogin(body.identifier, body.password, clientMeta(req)),
});
