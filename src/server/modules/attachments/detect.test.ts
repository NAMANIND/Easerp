import { describe, expect, it } from "vitest";
import { detectFileType, sanitizeFilename } from "./detect";

const bytes = (...n: number[]) => Uint8Array.from(n);
const ascii = (s: string) => Uint8Array.from([...s].map((c) => c.charCodeAt(0)));

describe("detectFileType", () => {
  it("recognises JPEG, PNG, WebP and PDF by their first bytes", () => {
    expect(detectFileType(bytes(0xff, 0xd8, 0xff, 0xe0, 0, 0x10))).toEqual({ mime: "image/jpeg", ext: "jpg" });
    expect(detectFileType(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0))).toEqual({ mime: "image/png", ext: "png" });
    expect(detectFileType(Uint8Array.from([...ascii("RIFF"), 1, 2, 3, 4, ...ascii("WEBPVP8 ")]))).toEqual({ mime: "image/webp", ext: "webp" });
    expect(detectFileType(ascii("%PDF-1.7\n"))).toEqual({ mime: "application/pdf", ext: "pdf" });
  });
  it("rejects everything else, whatever the file is called", () => {
    expect(detectFileType(ascii("<html><script>alert(1)</script>"))).toBeNull();
    expect(detectFileType(ascii("#!/bin/sh\nrm -rf /"))).toBeNull();
    expect(detectFileType(Uint8Array.from([...ascii("RIFF"), 1, 2, 3, 4, ...ascii("WAVEfmt ")]))).toBeNull(); // RIFF but not WebP
    expect(detectFileType(new Uint8Array())).toBeNull();
    expect(detectFileType(bytes(0xff, 0xd8))).toBeNull(); // too short to be a JPEG
  });
});

describe("documents and extra images", () => {
  it("accepts HEIC, AVIF, docx and doc", () => {
    expect(detectFileType(Uint8Array.from([0, 0, 0, 24, ...ascii("ftypheic")]))?.ext).toBe("heic");
    expect(detectFileType(Uint8Array.from([0, 0, 0, 24, ...ascii("ftypavif")]))?.ext).toBe("avif");
    expect(detectFileType(Uint8Array.from([0x50, 0x4b, 3, 4, ...ascii("....word/document.xml....")]))?.ext).toBe("docx");
    expect(detectFileType(Uint8Array.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1, ...Buffer.from("WordDocument", "utf16le")]))?.ext).toBe("doc");
  });
  it("rejects GIF, video, SVG, plain zip and other Office files", () => {
    expect(detectFileType(ascii("GIF89a......"))).toBeNull();
    expect(detectFileType(Uint8Array.from([0, 0, 0, 24, ...ascii("ftypmp42")]))).toBeNull();
    expect(detectFileType(Uint8Array.from([0, 0, 0, 24, ...ascii("ftypisom")]))).toBeNull();
    expect(detectFileType(ascii('<svg xmlns="http://www.w3.org/2000/svg"></svg>'))).toBeNull();
    expect(detectFileType(Uint8Array.from([0x50, 0x4b, 3, 4, ...ascii("....xl/workbook.xml")]))).toBeNull();
  });
});

describe("sanitizeFilename", () => {
  it("keeps a normal name and forces the detected extension", () => {
    expect(sanitizeFilename("Bill photo.jpeg", "jpg")).toBe("Bill photo.jpg");
    expect(sanitizeFilename("scan.exe", "pdf")).toBe("scan.pdf");
  });
  it("removes folders and path tricks", () => {
    expect(sanitizeFilename("../../etc/passwd", "png")).toBe("passwd.png");
    expect(sanitizeFilename("C:\\Users\\me\\logo.png", "png")).toBe("logo.png");
  });
  it("replaces odd or control characters and limits the length", () => {
    expect(sanitizeFilename("a\u0000b<script>.png", "png")).toBe("ab_script.png");
    expect(sanitizeFilename("x".repeat(300) + ".png", "png").length).toBeLessThanOrEqual(84);
  });
  it("falls back to 'file' when nothing is left", () => {
    expect(sanitizeFilename("...", "png")).toBe("file.png");
    expect(sanitizeFilename("", "jpg")).toBe("file.jpg");
  });
});
