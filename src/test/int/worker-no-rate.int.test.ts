import { describe, expect, it } from "vitest";
import { saveSiteDay } from "@/server/modules/payroll/attendance.service";
import { addBonus, summary } from "@/server/modules/payroll/ledger.service";
import { bonusBody, createWorkerBody, saveAttendanceBody } from "@/server/modules/payroll/schemas";
import { todayIST } from "@/server/modules/payroll/calc";
import { createWorker } from "@/server/modules/payroll/workers.service";
import { errorOf, newAdmin, newOrg, parse } from "./kit";
import { addSite } from "./world";

const today = () => todayIST().toISOString().slice(0, 10);
const balance = async (c: Parameters<typeof summary>[0], id: string) => BigInt(String(((await summary(c, id)) as unknown as { balance: unknown }).balance));

describe("workers with no fixed rate", () => {
  it("can be added to a site without a rate and paid a different amount each day", async () => {
    const { owner: c } = await newOrg(await newAdmin());
    const site = await addSite(c);
    const w = (await createWorker(c, parse(createWorkerBody, { name: "Daily wage", sites: [{ siteId: site.id, cycle: "DAILY" }] }))) as { id: string };
    const day = (entries: object[]) => saveSiteDay(c, parse(saveAttendanceBody, { siteId: site.id, date: today(), entries }));

    // present with no pay entered: refused with a message that says what to do
    expect((await errorOf(() => day([{ workerId: w.id, status: "PRESENT" }])))?.message).toMatch(/Enter the pay/);
    await day([{ workerId: w.id, status: "PRESENT", dayRate: "45000" }]);
    expect(await balance(c, w.id)).toBe(45_000n);
  });

  it("a bonus paid now leaves the balance unchanged and is not capped by what is owed", async () => {
    const { owner: c } = await newOrg(await newAdmin());
    const w = (await createWorker(c, parse(createWorkerBody, { name: "Bonus person", sites: [] }))) as { id: string };
    await addBonus(c, w.id, parse(bonusBody, { amount: "100000", bonusKind: "FESTIVAL", payNow: true, funds: "none" }));
    expect(await balance(c, w.id)).toBe(0n);
  });
});

describe("money out to a worker can be tagged with a site", () => {
  it("tags the entry with the site even when the worker is not assigned to it, and refuses a site from another firm", async () => {
    const admin = await newAdmin();
    const { owner: c } = await newOrg(admin);
    const other = (await newOrg(admin)).owner;
    const site = await addSite(c);
    const foreign = await addSite(other);
    const w = (await createWorker(c, parse(createWorkerBody, { name: "Not on site", sites: [] }))) as { id: string };
    const { giveAdvance } = await import("@/server/modules/payroll/ledger.service");
    const { advanceBody } = await import("@/server/modules/payroll/schemas");
    const r = (await giveAdvance(c, w.id, parse(advanceBody, { amount: "10000", siteId: site.id, funds: "none" }))) as { txnId: string };
    expect((await c.db.moneyTxn.findFirstOrThrow({ where: { id: r.txnId } })).siteId).toBe(site.id);
    expect((await errorOf(() => giveAdvance(c, w.id, parse(advanceBody, { amount: "10000", siteId: foreign.id, funds: "none" }))))?.code).toBe("NOT_FOUND");
  });
});
