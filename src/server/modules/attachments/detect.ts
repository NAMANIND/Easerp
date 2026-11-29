/**
 * File-type detection by MAGIC BYTES. The declared content-type and the file name are chosen by the sender,
 * so they are never trusted: only what the first bytes say decides whether a file is accepted.
 */
export type DetectedType =
  | { mime: "image/jpeg"; ext: "jpg" }
  | { mime: "image/png"; ext: "png" }
  | { mime: "image/webp"; ext: "webp" }
  | { mime: "image/heic"; ext: "heic" }
  | { mime: "image/avif"; ext: "avif" }
  | { mime: "image/bmp"; ext: "bmp" }
  | { mime: "image/tiff"; ext: "tiff" }
  | { mime: "application/pdf"; ext: "pdf" }
  | { mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document"; ext: "docx" }
  | { mime: "application/msword"; ext: "doc" };

/** Images (not GIF, not SVG: SVG can carry scripts), PDF and Word documents. Nothing else is ever stored. */
export const DOCUMENT_MIMES = new Set<string>(["application/pdf", "application/msword", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"]);

const ascii = (b: Uint8Array, at: number, len: number) => String.fromCharCode(...b.subarray(at, at + len));
const contains = (b: Uint8Array, text: string, wide = false) => Buffer.from(b.buffer, b.byteOffset, b.byteLength).includes(Buffer.from(text, wide ? "utf16le" : "latin1"));

const startsWith = (b: Uint8Array, sig: number[], at = 0) => b.length >= at + sig.length && sig.every((v, i) => b[at + i] === v);

export function detectFileType(bytes: Uint8Array): DetectedType | null {
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return { mime: "image/jpeg", ext: "jpg" };
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return { mime: "image/png", ext: "png" };
  // WebP: "RIFF" <4 byte size> "WEBP"
  if (startsWith(bytes, [0x52, 0x49, 0x46, 0x46]) && startsWith(bytes, [0x57, 0x45, 0x42, 0x50], 8)) return { mime: "image/webp", ext: "webp" };
  if (startsWith(bytes, [0x25, 0x50, 0x44, 0x46, 0x2d])) return { mime: "application/pdf", ext: "pdf" }; // "%PDF-"
  // HEIC (iPhone) and AVIF: an "ftyp" box at byte 4 with a known brand
  if (bytes.length >= 12 && ascii(bytes, 4, 4) === "ftyp") {
    const brand = ascii(bytes, 8, 4);
    if (["heic", "heix", "hevc", "hevx", "mif1", "msf1"].includes(brand)) return { mime: "image/heic", ext: "heic" };
    if (brand === "avif" || brand === "avis") return { mime: "image/avif", ext: "avif" };
  }
  if (startsWith(bytes, [0x42, 0x4d]) && bytes.length > 26) return { mime: "image/bmp", ext: "bmp" };
  if (startsWith(bytes, [0x49, 0x49, 0x2a, 0x00]) || startsWith(bytes, [0x4d, 0x4d, 0x00, 0x2a])) return { mime: "image/tiff", ext: "tiff" };
  // Word. .docx is a zip holding word/document.xml; .doc is an old OLE file with a "WordDocument" stream.
  if (startsWith(bytes, [0x50, 0x4b, 0x03, 0x04]) && contains(bytes, "word/document.xml")) return { mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", ext: "docx" };
  if (startsWith(bytes, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]) && contains(bytes, "WordDocument", true)) return { mime: "application/msword", ext: "doc" };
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
