import { describe, expect, it } from "vitest";
import { dashboardSeries } from "@/server/modules/dashboard/service";
import { newAdmin, newOrg } from "./kit";
import { addExpense, addFund } from "./world";

const big = (v: unknown) => BigInt(String(v));
const fresh = async (opts?: Parameters<typeof newOrg>[1]) => (await newOrg(await newAdmin(), opts)).owner;

describe("dashboard chart data", () => {
  it("totals, per-day buckets and the running balance add up", async () => {
    const c = await fresh();
    await addFund(c, 100_000, { date: "2026-11-10" });                 // +1,000 on 10 Nov
    await addExpense(c, 30_000, "auto", { date: "2026-11-12" });       // -300 on 12 Nov
    const r = await dashboardSeries(c, "30d", "2026-11-22");
    const m = r.money!;
    expect(r.range).toMatchObject({ granularity: "day", start: "2026-10-24", end: "2026-11-22" });
    expect(m.series).toHaveLength(30);
    expect(big(m.totals.in)).toBe(100_000n);
    expect(big(m.totals.out)).toBe(30_000n);
    expect(big(m.balance)).toBe(70_000n);
    expect(big(m.series.find((x) => x.date === "2026-11-10")!.in)).toBe(100_000n);
    expect(big(m.series.find((x) => x.date === "2026-11-09")!.balance)).toBe(0n);   // before the money arrived
    expect(big(m.series.find((x) => x.date === "2026-11-12")!.balance)).toBe(70_000n);
    expect(m.byCategory.reduce((s, x) => s + big(x.amount), 0n)).toBe(30_000n);
  });

  it("voided money is left out", async () => {
    const c = await fresh();
    await addFund(c, 50_000, { date: "2026-11-10" });
    const e = await addExpense(c, 20_000, "auto", { date: "2026-11-11" });
    const { voidTxn } = await import("@/server/modules/money/posting");
    await c.db.$transaction((tx) => voidTxn(tx, c, e.id as string, "test"));
    const m = (await dashboardSeries(c, "30d", "2026-11-22")).money!;
    expect(big(m.totals.out)).toBe(0n);
    expect(big(m.balance)).toBe(50_000n);
  });

  it("12 months groups by month, and the previous period is reported for comparison", async () => {
    const c = await fresh();
    await addFund(c, 10_000, { date: "2026-10-05" });
    await addFund(c, 20_000, { date: "2026-10-25" });
    const r = await dashboardSeries(c, "12m", "2026-11-22");
    expect(r.range.granularity).toBe("month");
    expect(r.money!.series).toHaveLength(12);
    expect(big(r.money!.series.find((x) => x.date === "2026-10")!.in)).toBe(30_000n);
    const prev = await dashboardSeries(c, "30d", "2026-11-22"); // 24 Oct .. 22 Nov: only the 25 Oct fund
    expect(big(prev.money!.totals.in)).toBe(20_000n);
    expect(big(prev.money!.previous.in)).toBe(10_000n);           // 24 Sep .. 23 Oct: the 5 Oct fund
  });

  it("only includes the modules the person can see", async () => {
    const payrollOnly = await fresh({ modules: ["PAYROLL"] });
    const r = await dashboardSeries(payrollOnly, "30d", "2026-11-22");
    expect(r.money).toBeNull();
    expect(r.billing).toBeNull();
    expect(r.payroll).not.toBeNull();
  });
});
