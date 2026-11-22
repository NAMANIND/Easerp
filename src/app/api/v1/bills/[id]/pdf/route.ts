import { z } from "zod";
import { route } from "@/server/http/route";
import { renderBillPdf } from "@/server/modules/billing/pdf/render";

const query = z.object({
  copy: z.enum(["none", "original", "duplicate", "triplicate", "all"]).default("none"),
  download: z.enum(["1"]).optional(),
});

/** GET /api/v1/bills/:id/pdf?copy=none|original|duplicate|triplicate|all&download=1 — the bill as a PDF. */
export const GET = route({
  auth: "tenant",
  permission: "billing:view",
  query,
  handler: async ({ ctx, params, query }) => {
    const { buffer, filename } = await renderBillPdf(ctx, params.id!, query.copy);
    return new Response(new Uint8Array(buffer), {
      headers: {
        "content-type": "application/pdf",
        "content-disposition": `${query.download ? "attachment" : "inline"}; filename="${filename}"`,
        "cache-control": "private, no-store",
      },
    });
  },
});
