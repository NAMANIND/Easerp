import { route } from "@/server/http/route";
import { publicBill } from "@/server/modules/billing/share";

/** GET /api/public/bills/:token — the bill behind a share link. No sign-in; the signed token is the key. */
export const GET = route({ auth: "public", handler: ({ params }) => publicBill(params.token!) });
