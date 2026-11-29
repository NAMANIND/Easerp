import { route } from "@/server/http/route";
import { previewPdfBody } from "@/server/modules/billing/schemas";
import { renderDraftBillPdf } from "@/server/modules/billing/pdf/render";

/** Rendering a PDF takes a moment (and the database may be far away), so allow more than the default. */
export const maxDuration = 60;

/** POST /api/v1/bills/preview-pdf — the bill-being-written as the real PDF, for the live preview. Saves nothing. */
export const POST = route({
  auth: "tenant",
  permission: "billing:bill",
  body: previewPdfBody,
  handler: async ({ ctx, body }) => {
    const { buffer } = await renderDraftBillPdf(ctx, body);
    return new Response(new Uint8Array(buffer), { headers: { "content-type": "application/pdf", "content-disposition": 'inline; filename="preview.pdf"', "cache-control": "private, no-store" } });
  },
});
