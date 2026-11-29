import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { db } from "@/server/db/client";
import { uploadAttachment } from "@/server/modules/attachments/service";
import { POST as createTxn } from "@/app/api/v1/txns/route";
import { addMember, call, cashAccountId, errorOf, newAdmin, newOrg } from "./kit";

process.env.STORAGE_DRIVER = "local";
process.env.UPLOAD_DIR = mkdtempSync(path.join(tmpdir(), "easerp-up-"));

const file = (bytes: Uint8Array | Buffer, name: string) => new File([new Uint8Array(bytes)], name);
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(64)]);
const DOCX = Buffer.concat([Buffer.from([0x50, 0x4b, 3, 4]), Buffer.from("....word/document.xml....")]);

describe("uploads", () => {
  it("stores an image under client/firm/purpose and keeps only the key in the database", async () => {
    const org = await newOrg(await newAdmin());
    const done = await uploadAttachment(org.owner, file(PNG, "bill.png"), "expense");
    const row = await db.attachment.findUniqueOrThrow({ where: { id: done.id } });
    expect(row.storageKey).toBe(`${org.owner.clientId}/${org.id}/expense/${done.id}`);
    expect(row.storageKey).not.toContain("http");
  });

  it("accepts a Word file but not GIF, video, SVG or an exe renamed to .jpg", async () => {
    const org = await newOrg(await newAdmin());
    expect((await uploadAttachment(org.owner, file(DOCX, "note.docx"), "other")).filename).toBe("note.docx");
    for (const [bytes, name] of [
      [Buffer.from("GIF89a" + "x".repeat(40)), "a.gif"],
      [Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from("ftypmp42" + "x".repeat(40))]), "v.mp4"],
      [Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>'), "a.svg"],
      [Buffer.from("MZ" + "x".repeat(60)), "evil.jpg"],
    ] as const) {
      expect((await errorOf(() => uploadAttachment(org.owner, file(bytes, name), "other")))?.message).toBe("Use an image, PDF or Word file");
    }
  });

  it("refuses anything over 5 MB", async () => {
    const org = await newOrg(await newAdmin());
    const big = Buffer.concat([PNG, Buffer.alloc(5 * 1024 * 1024)]);
    expect((await errorOf(() => uploadAttachment(org.owner, file(big, "big.png"), "other")))?.message).toBe("That file is too big. The limit is 5 MB");
  });

  it("money in can carry a photo, and only someone who may receive money can upload it", async () => {
    const org = await newOrg(await newAdmin());
    const photo = await uploadAttachment(org.owner, file(PNG, "cheque.png"), "receipt");
    const r = await call(createTxn, { method: "POST", url: "/api/v1/txns", body: { direction: "IN", amount: "500000", date: "2026-11-20", accountId: await cashAccountId(org.owner), fundType: "OTHER", attachmentId: photo.id } });
    expect(r.status).toBe(201);
    const txn = await db.moneyTxn.findFirstOrThrow({ where: { orgId: org.id, direction: "IN" } });
    expect(txn.attachmentId).toBe(photo.id);
    const viewer = await addMember(org.id, "Viewer");
    expect((await errorOf(() => uploadAttachment(viewer.ctx, file(PNG, "x.png"), "receipt")))?.code).toBe("FORBIDDEN");
  });
});
