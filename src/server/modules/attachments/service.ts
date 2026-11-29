import { randomUUID } from "node:crypto";
import type { TenantCtx } from "../../auth/context";
import { AppError, notFound } from "../../http/errors";
import type { Permission } from "../../permissions";
import { detectFileType, sanitizeFilename } from "./detect";
import { getStorage } from "./storage";

export const ATTACHMENT_PURPOSES = ["logo", "signature", "challan", "expense", "receipt", "other"] as const;
export type AttachmentPurpose = (typeof ATTACHMENT_PURPOSES)[number];

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

/** Who may upload what. `null` = any signed-in member. */
const PERMISSION: Record<AttachmentPurpose, Permission | null> = {
  logo: "settings:edit",
  signature: "settings:edit",
  challan: "billing:challan",
  expense: "money:add",
  receipt: "money:receive", // a photo or document for money coming in
  other: null,
};

/** Logo and signature end up on the bill PDF, which can only embed JPEG and PNG. */
const PDF_SAFE_ONLY = new Set<AttachmentPurpose>(["logo", "signature"]);

const bad = (message: string) => new AppError("VALIDATION", message, { file: message });

/*
 * Orphan files: a replaced or removed logo, or a photo whose form was abandoned, stays in storage.
 * That is small and harmless; a periodic job can later delete attachments that no row references.
 */
export async function uploadAttachment(ctx: TenantCtx, file: File, purpose: AttachmentPurpose) {
  const needed = PERMISSION[purpose];
  if (needed) ctx.require(needed);

  if (file.size === 0) throw bad("That file is empty");
  if (file.size > MAX_UPLOAD_BYTES) throw bad("That file is too big. The limit is 5 MB");

  const bytes = Buffer.from(await file.arrayBuffer());
  const type = detectFileType(bytes);
  if (!type) throw bad("Use an image, PDF or Word file");
  if (PDF_SAFE_ONLY.has(purpose) && type.mime !== "image/jpeg" && type.mime !== "image/png") throw bad("Use a JPG or PNG image for this");

  const id = randomUUID();
  // Folder layout in the bucket: client / firm / kind of file / file. Ids, not names, so renaming never moves files.
  const storageKey = `${ctx.clientId}/${ctx.orgId}/${purpose}/${id}`;
  const storage = getStorage();
  await storage.put(storageKey, bytes);
  try {
    const row = await ctx.db.attachment.create({
      data: { id, storageKey, filename: sanitizeFilename(file.name, type.ext), mime: type.mime, sizeBytes: bytes.length, uploadedById: ctx.user.id } as never,
    });
    return { id: row.id, filename: row.filename, mime: row.mime, sizeBytes: row.sizeBytes };
  } catch (e) {
    await storage.delete(storageKey).catch(() => undefined); // do not leave a file without a row
    throw e;
  }
}

/** The metadata and bytes of one attachment of THIS organization (anything else is "not found"). */
export async function readAttachment(ctx: TenantCtx, id: string) {
  const row = await ctx.db.attachment.findFirst({ where: { id } }); // ctx.db adds the org filter
  if (!row) throw notFound("File");
  const bytes = await getStorage().get(row.storageKey);
  if (!bytes) throw notFound("File");
  return { row, bytes };
}

/** For server-side rendering (PDF): the bytes of an image, or null when it is missing or unreadable. */
export async function loadImageForPdf(ctx: TenantCtx, id: string | null | undefined): Promise<{ data: Buffer; format: "png" | "jpg" } | null> {
  if (!id) return null;
  try {
    const { row, bytes } = await readAttachment(ctx, id);
    if (row.mime === "image/png") return { data: bytes, format: "png" };
    if (row.mime === "image/jpeg") return { data: bytes, format: "jpg" };
    return null;
  } catch {
    return null;
  }
}
