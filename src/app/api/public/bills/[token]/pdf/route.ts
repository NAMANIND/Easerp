import { z } from "zod";
import { route } from "@/server/http/route";
import { publicBillPdf } from "@/server/modules/billing/share";

const query = z.object({ download: z.enum(["1"]).optional() });

/** GET /api/public/bills/:token/pdf?download=1 — the bill as a PDF for a share link. */
export const maxDuration = 60;

export const GET = route({
  auth: "public",
  query,
  handler: async ({ params, query }) => {
    const { buffer, filename } = await publicBillPdf(params.token!);
    return new Response(new Uint8Array(buffer), {
      headers: { "content-type": "application/pdf", "content-disposition": `${query.download ? "attachment" : "inline"}; filename="${filename}"`, "cache-control": "private, no-store" },
    });
  },
});
