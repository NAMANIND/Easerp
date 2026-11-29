"use client";
import { useCallback, useState } from "react";
import { ApiError } from "@/shared/api-client";
import { toast } from "@/ui/mobile/toast";

export type UploadPurpose = "logo" | "signature" | "challan" | "expense" | "receipt" | "other";
export interface UploadedFile { id: string; filename: string; mime: string; sizeBytes: number }

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
/** Where a stored file can be shown or opened (only for signed-in members of the same organization). */
export const attachmentUrl = (id: string) => `/api/v1/attachments/${id}`;

/** Phone photos are huge. Shrink big bill photos to about 1600px JPEG (usually 200-400 KB) before sending (logos keep their original). */
async function shrinkPhoto(file: File): Promise<File> {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size < 400_000) return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/jpeg", 0.8));
    return blob && blob.size < file.size ? new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" }) : file;
  } catch {
    return file; // e.g. a format the browser cannot decode: let the server decide
  }
}

const DOC_EXT = /\.(pdf|docx?)$/i;
/** Images, PDF and Word only. No GIF (animated or not), no video. The server checks the real bytes again. */
export const acceptsFile = (f: File) => (f.type.startsWith("image/") && f.type !== "image/gif" && f.type !== "image/svg+xml") || f.type === "application/pdf" || f.type === "application/msword" || f.type === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" || (f.type === "" && DOC_EXT.test(f.name));
export const FILE_ACCEPT = "image/*,application/pdf,.doc,.docx";

/** POSTs the file as multipart form data (the JSON api-client cannot). Throws ApiError with the server's message. */
export async function uploadFile(file: File, purpose: UploadPurpose): Promise<UploadedFile> {
  if (file.size === 0) throw new ApiError("VALIDATION", "That file is empty", 400);
  if (!acceptsFile(file)) throw new ApiError("VALIDATION", "Use an image, PDF or Word file", 400);
  const send = purpose === "logo" || purpose === "signature" ? file : await shrinkPhoto(file);
  if (send.size > MAX_UPLOAD_BYTES) throw new ApiError("VALIDATION", "That file is too big. The limit is 5 MB", 400);

  const form = new FormData();
  form.append("file", send);
  form.append("purpose", purpose);
  const res = await fetch("/api/v1/attachments", { method: "POST", body: form, credentials: "same-origin" });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const e = json.error ?? { code: "INTERNAL", message: "Could not upload that file" };
    throw new ApiError(e.code, e.message, res.status, e.fields);
  }
  return json.data as UploadedFile;
}

/** `upload(file)` with a busy flag; failures show a toast and resolve to null. */
export function useUpload(purpose: UploadPurpose) {
  const [busy, setBusy] = useState(false);
  const upload = useCallback(async (file: File): Promise<UploadedFile | null> => {
    setBusy(true);
    try {
      return await uploadFile(file, purpose);
    } catch (e) {
      toast(e instanceof ApiError ? e.message : "Could not upload that file", { tone: "error" });
      return null;
    } finally {
      setBusy(false);
    }
  }, [purpose]);
  return { upload, busy };
}
