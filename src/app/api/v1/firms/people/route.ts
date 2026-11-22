import { route } from "@/server/http/route";
import { clientPeople } from "@/server/modules/firms/service";

/** GET /api/v1/firms/people — everyone across this client's firms (to add an existing person to another firm). */
export const GET = route({ auth: "tenant", handler: ({ ctx }) => clientPeople(ctx) });
