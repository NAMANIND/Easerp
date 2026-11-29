import { route } from "@/server/http/route";
import { readAttachment } from "@/server/modules/attachments/service";

/** GET /api/v1/attachments/:id — the file itself, only for the organization that uploaded it. */
export const GET = route({
  auth: "tenant",
  handler: async ({ ctx, params }) => {
    const { row, bytes } = await readAttachment(ctx, params.id!);
    return new Response(new Uint8Array(bytes), {
      headers: {
        "content-type": row.mime, // detected from the bytes at upload, never what the sender claimed
        "content-length": String(bytes.length),
        // Images and PDFs open in the browser; Word files are downloaded.
        "content-disposition": `${row.mime.startsWith("image/") || row.mime === "application/pdf" ? "inline" : "attachment"}; filename="${row.filename}"`,
        "cache-control": "private, max-age=3600",
        "x-content-type-options": "nosniff",
        "content-security-policy": "default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'; sandbox",
      },
    });
  },
});
