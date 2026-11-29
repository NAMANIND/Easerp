import { z } from "zod";
import { AppError } from "@/server/http/errors";
import { Created, route } from "@/server/http/route";
import { ATTACHMENT_PURPOSES, MAX_UPLOAD_BYTES, uploadAttachment } from "@/server/modules/attachments/service";

const purposeSchema = z.enum(ATTACHMENT_PURPOSES).default("other");

/**
 * POST /api/v1/attachments (multipart/form-data: file, purpose?) — upload an image, PDF or Word file up to 5 MB.
 * purpose = logo | signature | challan | expense | other decides who may upload it.
 */
export const POST = route({
  auth: "tenant",
  handler: async ({ ctx, req }) => {
    // Refuse oversized bodies before reading them into memory.
    const length = Number(req.headers.get("content-length") ?? 0);
    if (length > MAX_UPLOAD_BYTES + 512 * 1024) throw new AppError("VALIDATION", "That file is too big. The limit is 5 MB", { file: "Too big" });

    const form = await req.formData().catch(() => {
      throw new AppError("VALIDATION", "Send the file as multipart form data", { file: "No file" });
    });
    const file = form.get("file");
    if (!(file instanceof File)) throw new AppError("VALIDATION", "Choose a file to upload", { file: "No file" });
    const purpose = purposeSchema.safeParse(form.get("purpose") ?? undefined);
    if (!purpose.success) throw new AppError("VALIDATION", "Unknown upload purpose", { purpose: "Unknown" });

    return new Created(await uploadAttachment(ctx, file, purpose.data));
  },
});
