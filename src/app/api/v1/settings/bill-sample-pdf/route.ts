import { route } from "@/server/http/route";
import { sampleBillBody } from "@/server/modules/billing/schemas";
import { renderSampleBillPdf } from "@/server/modules/billing/pdf/render";

export const maxDuration = 60;

/** POST /api/v1/settings/bill-sample-pdf — a sample bill in your own business details, drawn with the settings form's current look. Saves nothing. */
export const POST = route({
  auth: "tenant",
  permission: "billing:view",
  body: sampleBillBody,
  handler: async ({ ctx, body }) => {
    const { buffer } = await renderSampleBillPdf(ctx, body);
    return new Response(new Uint8Array(buffer), { headers: { "content-type": "application/pdf", "content-disposition": 'inline; filename="sample.pdf"', "cache-control": "private, no-store" } });
  },
});
