import { describe, expect, it } from "vitest";
import type { TenantCtx } from "@/server/auth/context";
import { db } from "@/server/db/client";
import { gstinChecksumChar } from "@/shared/gst";
import { createBill, getBill, previewBill, voidBill } from "@/server/modules/billing/bills";
import { createCustomer } from "@/server/modules/billing/customers";
import { renderBillPdf, renderDraftBillPdf, renderSampleBillPdf } from "@/server/modules/billing/pdf/render";
import { createBillBody, createCustomerBody, previewBillBody } from "@/server/modules/billing/schemas";
import { errorOf, newAdmin, newOrg, parse } from "./kit";
import { addBill, addChallan, addCustomer } from "./world";

const big = (v: unknown) => BigInt(String(v));
const withChecksum = (first14: string) => first14 + gstinChecksumChar(first14);
const GUJARAT_GSTIN = withChecksum("24AAPFU0939F1Z");
const fresh = async (opts?: Parameters<typeof newOrg>[1]) => (await newOrg(await newAdmin(), opts)).owner;
const item = (rate = "100000", gst = 18) => ({ description: "Cement", qty: "1", rate, gstRate: gst, hsn: "2523" });

describe("challans", () => {
  it("the same book and bill number twice is DUPLICATE_CHALLAN; a different number is fine", async () => {
    const c = await fresh();
    const cust = await addCustomer(c);
    const { createChallan } = await import("@/server/modules/billing/challans");
    const { createChallanBody } = await import("@/server/modules/billing/schemas");
    const make = (billNo: string) => createChallan(c, parse(createChallanBody, { customerId: cust.id, bookNo: "7", billNo, date: "2026-11-10", amountOnly: "10000" }));
    await make("101");
    expect(await errorOf(() => make("101"))).toMatchObject({ code: "DUPLICATE_CHALLAN" });
    expect(await errorOf(() => make("102"))).toBeNull();
    expect(await db.challan.count({ where: { orgId: c.orgId } })).toBe(2);
  });
});

describe("bills from challans", () => {
  it("billing marks challans BILLED; a challan cannot be on two bills; voiding returns it to OPEN", async () => {
    const c = await fresh();
    const cust = await addCustomer(c);
    const ch1 = await addChallan(c, cust.id, "100000");
    const ch2 = await addChallan(c, cust.id, "50000");
    const bill = await addBill(c, cust.id, { type: "SIMPLE", challanIds: [ch1.id, ch2.id] });
    expect(big(bill.total)).toBe(150_000n);
    for (const id of [ch1.id, ch2.id]) expect((await db.challan.findUniqueOrThrow({ where: { id } })).status).toBe("BILLED");

    expect(await errorOf(() => addBill(c, cust.id, { type: "SIMPLE", challanIds: [ch1.id] }))).not.toBeNull();

    await voidBill(c, bill.id, "wrong customer");
    for (const id of [ch1.id, ch2.id]) expect((await db.challan.findUniqueOrThrow({ where: { id } })).status).toBe("OPEN");
    const again = await addBill(c, cust.id, { type: "SIMPLE", challanIds: [ch1.id, ch2.id] }); // they can be billed again
    expect(big(again.total)).toBe(150_000n);
  });

  it("another customer's challans can never be put on this customer's bill", async () => {
    const c = await fresh();
    const a = await addCustomer(c);
    const b = await addCustomer(c);
    const chB = await addChallan(c, b.id);
    expect(await errorOf(() => addBill(c, a.id, { type: "SIMPLE", challanIds: [chB.id] }))).not.toBeNull();
    expect((await db.challan.findUniqueOrThrow({ where: { id: chB.id } })).status).toBe("OPEN");
  });
});

describe("bill numbers", () => {
  it("10 bills created at the same moment get 10 different, gap-free numbers", async () => {
    const c = await fresh();
    const cust = await addCustomer(c);
    const results = await Promise.allSettled(Array.from({ length: 10 }, () => addBill(c, cust.id, { type: "SIMPLE", items: [{ description: "x", qty: "1", rate: "1000" }] })));
    const failed = results.filter((r) => r.status === "rejected");
    expect(failed.map((f) => String((f as PromiseRejectedResult).reason))).toEqual([]);
    const numbers = (await db.bill.findMany({ where: { orgId: c.orgId }, select: { number: true } })).map((b) => b.number).sort();
    expect(new Set(numbers).size).toBe(10);
    const serial = numbers.map((n) => Number(n.replace(/\D/g, "")));
    expect(Math.max(...serial) - Math.min(...serial)).toBe(9); // consecutive: no number skipped or reused
  });

  it("a voided bill's number is not handed out again", async () => {
    const c = await fresh();
    const cust = await addCustomer(c);
    const one = await addBill(c, cust.id, { type: "SIMPLE", items: [{ description: "x", qty: "1", rate: "1000" }] });
    await voidBill(c, one.id, "mistake");
    const two = await addBill(c, cust.id, { type: "SIMPLE", items: [{ description: "x", qty: "1", rate: "1000" }] });
    expect(two.number).not.toBe(one.number);
  });
});

describe("GST", () => {
  it("a GST invoice is refused until the company has a valid GSTIN; a simple bill is fine", async () => {
    const c = await fresh({ gstin: null });
    const cust = await addCustomer(c);
    const gst = await errorOf(() => addBill(c, cust.id, { type: "GST_INVOICE", items: [item()] }));
    expect(gst).toMatchObject({ code: "INVALID_STATE" });
    expect(gst?.message).toMatch(/GSTIN/);
    expect(await errorOf(() => addBill(c, cust.id, { type: "SIMPLE", items: [item()] }))).toBeNull();
    expect(await db.bill.count({ where: { orgId: c.orgId, type: "GST_INVOICE" } })).toBe(0);
  });

  it("same state: tax is split into CGST and SGST (half each)", async () => {
    const c = await fresh(); // supplier is Maharashtra (27)
    const cust = (await createCustomer(c, parse(createCustomerBody, { name: "Local", stateCode: "27" }))) as { id: string };
    const bill = await addBill(c, cust.id, { type: "GST_INVOICE", items: [item("100000", 18)] });
    const b = (await getBill(c, bill.id)) as unknown as { taxMode: string; cgst: unknown; sgst: unknown; igst: unknown; total: unknown };
    expect(b.taxMode).toBe("CGST_SGST");
    expect(big(b.cgst)).toBe(9_000n);
    expect(big(b.sgst)).toBe(9_000n);
    expect(big(b.igst)).toBe(0n);
    expect(big(b.total)).toBe(118_000n);
  });

  it("another state: the whole tax is IGST", async () => {
    const c = await fresh();
    const cust = (await createCustomer(c, parse(createCustomerBody, { name: "Gujarat Co", gstin: GUJARAT_GSTIN, stateCode: "24" }))) as { id: string };
    const bill = await addBill(c, cust.id, { type: "GST_INVOICE", items: [item("100000", 18)] });
    const b = (await getBill(c, bill.id)) as unknown as { taxMode: string; cgst: unknown; sgst: unknown; igst: unknown; total: unknown };
    expect(b.taxMode).toBe("IGST");
    expect(big(b.igst)).toBe(18_000n);
    expect(big(b.cgst)).toBe(0n);
    expect(big(b.sgst)).toBe(0n);
    expect(big(b.total)).toBe(118_000n);
  });

  it("a customer with an invalid GSTIN cannot be billed as a GST invoice until it is fixed", async () => {
    const c = await fresh();
    const bad = await errorOf(() => createCustomer(c, parse(createCustomerBody, { name: "Bad", gstin: "27AAPFU0939F1ZZ" })));
    // either rejected up front, or accepted and rejected at billing: never silently billed
    if (bad === null) {
      const cust = await db.customer.findFirstOrThrow({ where: { orgId: c.orgId, name: "Bad" } });
      expect(await errorOf(() => addBill(c, cust.id, { type: "GST_INVOICE", items: [item()] }))).not.toBeNull();
    } else {
      expect(bad.code).toBe("VALIDATION");
    }
  });

  it("the supplier details on a bill are frozen when it is made", async () => {
    const c: TenantCtx = await fresh();
    const cust = await addCustomer(c);
    const bill = await addBill(c, cust.id, { type: "GST_INVOICE", items: [item()] });
    await c.db.orgSettings.update({ where: { orgId: c.orgId }, data: { legalName: "Renamed Co", address: "New address" } });
    const b = (await getBill(c, bill.id)) as unknown as { supplierSnapshot: { name: string } };
    expect(b.supplierSnapshot.name).not.toBe("Renamed Co");
    void createBill; void createBillBody;
  });
});

describe("bill preview (nothing saved)", () => {
  it("previews a bill from challans with the same total as creating it, and leaves the challans open", async () => {
    const c = await fresh();
    const cust = await addCustomer(c);
    const ch1 = await addChallan(c, cust.id, "100000");
    const ch2 = await addChallan(c, cust.id, "50000");
    const p = await previewBill(c, parse(previewBillBody, { customerId: cust.id, type: "SIMPLE", challanIds: [ch1.id, ch2.id] }));
    expect(big(p.total)).toBe(150_000n);
    expect(p.lines.length).toBeGreaterThan(0);
    for (const id of [ch1.id, ch2.id]) expect((await db.challan.findUniqueOrThrow({ where: { id } })).status).toBe("OPEN");
    expect(await db.bill.count({ where: { customerId: cust.id } })).toBe(0);
    const bill = await addBill(c, cust.id, { type: "SIMPLE", challanIds: [ch1.id, ch2.id] });
    expect(big(bill.total)).toBe(big(p.total));
  });
  it("draws a draft as a real PDF, saving nothing, for every template", async () => {
    const c = await fresh();
    const cust = await addCustomer(c);
    for (const templateKey of ["classic", "modern", "compact"] as const) {
      const { buffer } = await renderDraftBillPdf(c, parse(previewBillBody, { customerId: cust.id, type: "SIMPLE", templateKey, items: [{ description: "Sand", qty: "2", rate: "50000" }] }));
      expect(buffer.subarray(0, 4).toString()).toBe("%PDF");
      expect(buffer.length).toBeGreaterThan(2000);
    }
    expect(await db.bill.count({ where: { customerId: cust.id } })).toBe(0);
    // the saved bill renders through the same path
    const bill = await addBill(c, cust.id, { type: "SIMPLE", items: [{ description: "Sand", qty: "2", rate: "50000" }] });
    expect((await renderBillPdf(c, bill.id)).buffer.subarray(0, 4).toString()).toBe("%PDF");
  });
  it("draws the settings sample from the form's choices, with or without a company GSTIN, saving nothing", async () => {
    const c = await fresh();
    for (const templateKey of ["classic", "modern", "compact"] as const) {
      const { buffer } = await renderSampleBillPdf(c, { templateKey, accentColor: "#1d4ed8", showUpiQr: true, upiId: "shop@okhdfcbank", terms: "Pay in 15 days" });
      expect(buffer.subarray(0, 4).toString()).toBe("%PDF");
    }
    await db.orgSettings.updateMany({ where: { orgId: c.orgId }, data: { gstin: GUJARAT_GSTIN, stateCode: "24" } });
    const { buffer } = await renderSampleBillPdf(c, { templateKey: "classic", accentColor: "#0f766e" });
    expect(buffer.subarray(0, 4).toString()).toBe("%PDF");
    expect(await db.bill.count({ where: { orgId: c.orgId } })).toBe(0);
  });
  it("needs challans or items", async () => {
    const c = await fresh();
    const cust = await addCustomer(c);
    expect(await errorOf(async () => previewBill(c, parse(previewBillBody, { customerId: cust.id, type: "SIMPLE" })))).not.toBeNull();
  });
});
