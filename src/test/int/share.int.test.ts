import { describe, expect, it } from "vitest";
import { voidBill } from "@/server/modules/billing/bills";
import { createBillShare, publicBill, publicBillPdf } from "@/server/modules/billing/share";
import { errorOf, newAdmin, newOrg } from "./kit";
import { addBill, addCustomer } from "./world";

const fresh = async () => (await newOrg(await newAdmin())).owner;
const tokenOf = (url: string) => url.split("/share/")[1]!;

describe("public bill share links", () => {
  it("a link opens that one bill without a login, and nothing else", async () => {
    const a = await fresh();
    const cust = await addCustomer(a);
    const bill = await addBill(a, cust.id, { type: "SIMPLE", items: [{ description: "Cement", qty: "1", rate: "100000" }] });
    const { url, text } = await createBillShare(a, bill.id, "https://app.test");
    expect(url.startsWith("https://app.test/share/")).toBe(true);
    expect(text).toContain(url);

    const shown = await publicBill(tokenOf(url));
    expect(shown.cancelled).toBe(false);
    expect((shown.bill as unknown as { id: string }).id).toBe(bill.id);
    expect((await publicBillPdf(tokenOf(url))).buffer.length).toBeGreaterThan(1000);
  });

  it("a forged or tampered token is refused", async () => {
    const a = await fresh();
    const cust = await addCustomer(a);
    const bill = await addBill(a, cust.id, { type: "SIMPLE", items: [{ description: "Cement", qty: "1", rate: "100000" }] });
    const t = tokenOf((await createBillShare(a, bill.id, "https://app.test")).url);
    expect(await errorOf(() => publicBill(t + "x"))).toMatchObject({ code: "NOT_FOUND" });
    expect(await errorOf(() => publicBill("garbage"))).toMatchObject({ code: "NOT_FOUND" });
  });

  it("another organization cannot create a link for this bill, and a voided bill stops working", async () => {
    const a = await fresh();
    const b = await fresh();
    const cust = await addCustomer(a);
    const bill = await addBill(a, cust.id, { type: "SIMPLE", items: [{ description: "Cement", qty: "1", rate: "100000" }] });
    expect(await errorOf(() => createBillShare(b, bill.id, "https://app.test"))).toMatchObject({ code: "NOT_FOUND" });

    const t = tokenOf((await createBillShare(a, bill.id, "https://app.test")).url);
    await voidBill(a, bill.id, "entered by mistake");
    expect((await publicBill(t)).cancelled).toBe(true);
    expect(await errorOf(() => publicBillPdf(t))).toMatchObject({ code: "NOT_FOUND" });
    expect(await errorOf(() => createBillShare(a, bill.id, "https://app.test"))).toMatchObject({ code: "INVALID_STATE" });
  });
});
