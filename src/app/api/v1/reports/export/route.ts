import { z } from "zod";
import { route } from "@/server/http/route";
import { buildReportDoc, parseRange, reportCsv, REPORT_KINDS } from "@/server/modules/reports/export";
import { renderReportPdf } from "@/server/modules/reports/pdf";

export const maxDuration = 60;

const query = z.object({
  type: z.enum(REPORT_KINDS),
  format: z.enum(["pdf", "csv"]),
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

/** GET /api/v1/reports/export?type=billing|money|payroll&format=pdf|csv&from=&to= — the report as a file. Needs the module's view permission. */
export const GET = route({
  auth: "tenant",
  query,
  handler: async ({ ctx, query }) => {
    const { from, to } = parseRange(query.from, query.to);
    const doc = await buildReportDoc(ctx, query.type, from, to);
    const name = `${query.type}-report-${doc.from}-to-${doc.to}`;
    const pdf = query.format === "pdf";
    const body = pdf ? new Uint8Array(await renderReportPdf(doc)) : reportCsv(doc);
    return new Response(body, { headers: {
      "content-type": pdf ? "application/pdf" : "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="${name}.${query.format}"`,
      "cache-control": "private, no-store",
    } });
  },
});
