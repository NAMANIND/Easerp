/**
 * File-type detection by MAGIC BYTES. The declared content-type and the file name are chosen by the sender,
 * so they are never trusted: only what the first bytes say decides whether a file is accepted.
 */
export type DetectedType =
  | { mime: "image/jpeg"; ext: "jpg" }
  | { mime: "image/png"; ext: "png" }
  | { mime: "image/webp"; ext: "webp" }
  | { mime: "application/pdf"; ext: "pdf" };

const startsWith = (b: Uint8Array, sig: number[], at = 0) => b.length >= at + sig.length && sig.every((v, i) => b[at + i] === v);

export function detectFileType(bytes: Uint8Array): DetectedType | null {
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return { mime: "image/jpeg", ext: "jpg" };
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return { mime: "image/png", ext: "png" };
  // WebP: "RIFF" <4 byte size> "WEBP"
  if (startsWith(bytes, [0x52, 0x49, 0x46, 0x46]) && startsWith(bytes, [0x57, 0x45, 0x42, 0x50], 8)) return { mime: "image/webp", ext: "webp" };
  if (startsWith(bytes, [0x25, 0x50, 0x44, 0x46, 0x2d])) return { mime: "application/pdf", ext: "pdf" }; // "%PDF-"
  return null;
}

/**
 * A safe display name for a stored file: no folders, no control or odd characters, a short length, and an extension
 * that matches the DETECTED type (not whatever the sender claimed).
 */
export function sanitizeFilename(name: string, ext: string): string {
  const base = name.split(/[\\/]/).pop() ?? "";
  const withoutExt = base.replace(/\.[A-Za-z0-9]{1,6}$/, "");
  const cleaned = withoutExt
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .replace(/[^A-Za-z0-9._ -]+/g, "_")
    .replace(/_{2,}/g, "_")
    .replace(/^[.\s_-]+|[.\s_-]+$/g, "")
    .slice(0, 80)
    .trim();
  return `${cleaned || "file"}.${ext}`;
}
