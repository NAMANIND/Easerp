import { beforeAll, describe, expect, it } from "vitest";
import type { TenantCtx } from "@/server/auth/context";
import { db } from "@/server/db/client";
import { getSiteDay, saveSiteDay } from "@/server/modules/payroll/attendance.service";
import { giveAdvance, payOut, summary, voidEntry } from "@/server/modules/payroll/ledger.service";
import { advanceBody, payoutBody, saveAttendanceBody, siteDayQuery } from "@/server/modules/payroll/schemas";
import { createWorker } from "@/server/modules/payroll/workers.service";
import { createWorkerBody } from "@/server/modules/payroll/schemas";
import { todayIST } from "@/server/modules/payroll/calc";
import { addMember, errorOf, newAdmin, newOrg, parse } from "./kit";
import { addSite, addWorker } from "./world";

const big = (v: unknown) => BigInt(String(v));
const today = () => todayIST().toISOString().slice(0, 10);
const mark = (c: TenantCtx, siteId: string, workerId: string, status: "PRESENT" | "HALF" | "ABSENT" = "PRESENT") =>
  saveSiteDay(c, parse(saveAttendanceBody, { siteId, date: today(), entries: [{ workerId, status }] }));
const bal = async (c: TenantCtx, workerId: string) => big(((await summary(c, workerId)) as unknown as { balance: unknown }).balance);
const toPay = async (c: TenantCtx, workerId: string) => big(((await summary(c, workerId)) as unknown as { toPayNow: unknown }).toPayNow);

let c: TenantCtx;
beforeAll(async () => { c = (await newOrg(await newAdmin())).owner; });

describe("worker ledger: earnings, advances, payouts, voids", () => {
  it("a present day earns the day rate; a half day earns half", async () => {
    const site = await addSite(c);
    const w = await addWorker(c, site.id, "80000");
    await mark(c, site.id, w.id, "PRESENT");
    expect(await bal(c, w.id)).toBe(80_000n);
    await mark(c, site.id, w.id, "HALF"); // fixing the same day replaces the earning, it does not add a second one
    expect(await bal(c, w.id)).toBe(40_000n);
    await mark(c, site.id, w.id, "ABSENT");
    expect(await bal(c, w.id)).toBe(0n);
  });

  it("advance, overpay, payout, void: the balance is always earned − advances − payouts", async () => {
    const site = await addSite(c);
    const w = await addWorker(c, site.id, "80000");
    await mark(c, site.id, w.id, "PRESENT");
    await giveAdvance(c, w.id, parse(advanceBody, { amount: "20000", funds: "none" }));
    expect(await bal(c, w.id)).toBe(60_000n);

    // wages cannot be more than is owed
    expect(await errorOf(() => payOut(c, w.id, parse(payoutBody, { mode: "custom", amount: "70000", funds: "none" })))).toMatchObject({ code: "OVERPAY" });
    expect(await bal(c, w.id)).toBe(60_000n);

    await payOut(c, w.id, parse(payoutBody, { mode: "due", funds: "none" }));
    expect(await bal(c, w.id)).toBe(0n);
    expect(await errorOf(() => payOut(c, w.id, parse(payoutBody, { mode: "due", funds: "none" })))).not.toBeNull(); // nothing left to pay

    const payoutEntry = await db.workerLedgerEntry.findFirstOrThrow({ where: { workerId: w.id, type: "PAYOUT", voidedAt: null } });
    await voidEntry(c, payoutEntry.id, "paid the wrong worker");
    expect(await bal(c, w.id)).toBe(60_000n);
    const payout = await db.payout.findFirstOrThrow({ where: { workerId: w.id } });
    expect(payout.voidedAt).not.toBeNull();
    expect((await db.moneyTxn.findUniqueOrThrow({ where: { id: payoutEntry.txnId! } })).voidedAt).not.toBeNull();
  });

  it("an advance larger than earnings is allowed and leaves the worker owing us; voiding it restores the balance and its money row", async () => {
    const site = await addSite(c);
    const w = await addWorker(c, site.id, "80000");
    await mark(c, site.id, w.id, "PRESENT");
    await giveAdvance(c, w.id, parse(advanceBody, { amount: "120000", funds: "none" }));
    expect(await bal(c, w.id)).toBe(-40_000n);
    expect(await toPay(c, w.id)).toBeLessThanOrEqual(0n);
    const adv = await db.workerLedgerEntry.findFirstOrThrow({ where: { workerId: w.id, type: "ADVANCE" } });
    await voidEntry(c, adv.id, "entered twice");
    expect(await bal(c, w.id)).toBe(80_000n);
    expect((await db.moneyTxn.findUniqueOrThrow({ where: { id: adv.txnId! } })).voidedAt).not.toBeNull();
  });

  it("each payout gets its own slip number", async () => {
    const site = await addSite(c);
    const w = await addWorker(c, site.id, "80000");
    await mark(c, site.id, w.id, "PRESENT");
    await payOut(c, w.id, parse(payoutBody, { mode: "custom", amount: "30000", funds: "none" }));
    await payOut(c, w.id, parse(payoutBody, { mode: "custom", amount: "20000", funds: "none" }));
    const slips = (await db.payout.findMany({ where: { workerId: w.id } })).map((p) => p.slipNo);
    expect(new Set(slips).size).toBe(2);
    expect(await bal(c, w.id)).toBe(30_000n);
  });

  it("a payout draws from funds and is traced; voiding it reopens the fund", async () => {
    const o = (await newOrg(await newAdmin())).owner;
    const { addFund } = await import("./world");
    const fund = await addFund(o, 100_000);
    const site = await addSite(o);
    const w = await addWorker(o, site.id, "80000");
    await mark(o, site.id, w.id, "PRESENT");
    await payOut(o, w.id, parse(payoutBody, { mode: "due", funds: "auto" }));
    expect(await db.txnLink.count({ where: { orgId: o.orgId, parentTxnId: fund.id, voidedAt: null } })).toBe(1);
    const entry = await db.workerLedgerEntry.findFirstOrThrow({ where: { workerId: w.id, type: "PAYOUT" } });
    await voidEntry(o, entry.id, "undo");
    expect(await db.txnLink.count({ where: { orgId: o.orgId, parentTxnId: fund.id, voidedAt: null } })).toBe(0);
    expect((await db.fund.findUniqueOrThrow({ where: { id: fund.fund.id } })).finishedAt).toBeNull();
  });
});

describe("attendance", () => {
  it("a day's pay can differ from the site rate, is shown against it, and needs the rates permission", async () => {
    const site = await addSite(c);
    const w = await addWorker(c, site.id, "80000");
    await saveSiteDay(c, parse(saveAttendanceBody, { siteId: site.id, date: today(), entries: [{ workerId: w.id, status: "PRESENT", dayRate: "95000" }] }));
    expect(await bal(c, w.id)).toBe(95_000n);
    const day = await getSiteDay(c, parse(siteDayQuery, { siteId: site.id, date: today() }));
    const row = (day.workers as unknown as { ratePerDay: unknown; siteRatePerDay: unknown }[])[0]!;
    expect([big(row.ratePerDay), big(row.siteRatePerDay)]).toEqual([95_000n, 80_000n]);
    const sup = await addMember(c.orgId, "Supervisor");
    const err = await errorOf(() => saveSiteDay(sup.ctx, parse(saveAttendanceBody, { siteId: site.id, date: today(), entries: [{ workerId: w.id, status: "PRESENT", dayRate: "10000" }] })));
    expect(err?.code).toBe("FORBIDDEN");
  });
  it("marking the same worker at two sites on one day raises the double-site warning", async () => {
    const s1 = await addSite(c);
    const s2 = await addSite(c);
    const w = (await createWorker(c, parse(createWorkerBody, { name: "Double", sites: [{ siteId: s1.id, cycle: "DAILY", ratePerDay: "50000" }, { siteId: s2.id, cycle: "DAILY", ratePerDay: "50000" }] }))) as { id: string };
    await mark(c, s1.id, w.id, "PRESENT");
    await mark(c, s2.id, w.id, "PRESENT");
    const day = (await getSiteDay(c, parse(siteDayQuery, { siteId: s2.id, date: today() }))) as unknown as { workers: { workerId: string; doubleSiteWarning: boolean; unitsElsewhere: number }[] };
    const row = day.workers.find((x) => x.workerId === w.id)!;
    expect(row.doubleSiteWarning).toBe(true);
    expect(row.unitsElsewhere).toBeGreaterThan(0);
    // a half day at each is fine
    await mark(c, s1.id, w.id, "HALF");
    await mark(c, s2.id, w.id, "HALF");
    const again = (await getSiteDay(c, parse(siteDayQuery, { siteId: s2.id, date: today() }))) as unknown as typeof day;
    expect(again.workers.find((x) => x.workerId === w.id)!.doubleSiteWarning).toBe(false);
  });

  it("a guest at another site borrows their usual rate; a worker with no rate anywhere is refused", async () => {
    const s1 = await addSite(c);
    const s2 = await addSite(c);
    const regular = await addWorker(c, s1.id, "70000");
    await mark(c, s2.id, regular.id, "PRESENT"); // works: rate borrowed from site 1
    expect(await bal(c, regular.id)).toBe(70_000n);

    const noRate = (await createWorker(c, parse(createWorkerBody, { name: "No rate yet" }))) as { id: string };
    const err = await errorOf(() => mark(c, s1.id, noRate.id, "PRESENT"));
    expect(err).toMatchObject({ code: "VALIDATION" });
    expect(await bal(c, noRate.id)).toBe(0n);
    // marking absent needs no rate
    expect(await errorOf(() => mark(c, s1.id, noRate.id, "ABSENT"))).toBeNull();
  });
});

describe("attendance sheet date ranges", () => {
  it("returns the days of any range, not only a month, and refuses too long or reversed ones", async () => {
    const { getSheet } = await import("@/server/modules/payroll/attendance.service");
    const { sheetQuery } = await import("@/server/modules/payroll/schemas");
    const site = await addSite(c);
    const w = await addWorker(c, site.id, "80000");
    await mark(c, site.id, w.id, "HALF");
    const t = today();
    const sheet = await getSheet(c, parse(sheetQuery, { siteId: site.id, from: t, to: t }));
    expect(sheet.dates).toEqual([t]);
    expect(sheet.workers.find((x) => x.workerId === w.id)?.days[t]?.status).toBe("HALF");
    expect(big(sheet.workers.find((x) => x.workerId === w.id)?.earned)).toBe(40_000n); // half of 800 earned, not the full rate
    expect((await errorOf(() => getSheet(c, parse(sheetQuery, { siteId: site.id, from: "2026-01-01", to: "2026-06-01" }))))?.code).toBe("INVALID_STATE");
    expect((await errorOf(() => getSheet(c, parse(sheetQuery, { siteId: site.id, from: t, to: "2000-01-01" }))))?.code).toBe("INVALID_STATE");
  });
});
