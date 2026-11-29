import { describe, expect, it } from "vitest";
import { canMakeEntry, canOpen, entryAbilities, permissionsFor } from "./access";

const has = (...p: string[]) => (x: string) => p.includes(x);

describe("access rules", () => {
  it("opens areas by their view permission", () => {
    expect(canOpen("/billing/bills", has("billing:view"))).toBe(true);
    expect(canOpen("/billing/bills", has("payroll:view"))).toBe(false);
  });
  it("protects create pages with the write permission", () => {
    expect(canOpen("/billing/bills/new", has("billing:view"))).toBe(false);
    expect(canOpen("/billing/bills/new", has("billing:view", "billing:bill"))).toBe(true);
    expect(canOpen("/payroll/mark", has("payroll:view"))).toBe(false);
  });
  it("keeps team, roles, firms and business settings for the right people", () => {
    expect(canOpen("/settings/team", has("settings:edit"))).toBe(false);
    expect(canOpen("/settings/team", has("users:manage"))).toBe(true);
    expect(canOpen("/settings/business", has("settings:edit"))).toBe(true);
  });
  it("leaves the settings home and account page open to everyone", () => {
    expect(permissionsFor("/settings")).toEqual([]);
    expect(permissionsFor("/settings/account")).toEqual([]);
    expect(permissionsFor("/")).toEqual([]);
  });
  it("shows New entry only to people who can make one", () => {
    expect(canMakeEntry(has("money:view"))).toBe(false);
    expect(canMakeEntry(has("money:receive"))).toBe(true);
  });
});

describe("entryAbilities", () => {
  const as = (...perms: string[]) => entryAbilities((p) => perms.includes(p));
  it("a billing clerk can take money in (and customer payments) but not spend", () => {
    const a = as("billing:payment", "money:receive", "money:view");
    expect(a.out).toBe(false); expect(a.in).toBe(true); expect(a.customerPayment).toBe(true); expect(a.fundIn).toBe(true);
  });
  it("a supervisor can spend and give advances but not take money in or pay wages", () => {
    const a = as("money:add", "payroll:advance", "payroll:attendance");
    expect(a.expense).toBe(true); expect(a.advance).toBe(true); expect(a.wages).toBe(false); expect(a.in).toBe(false); expect(a.undo).toBe(false);
  });
  it("a viewer can make no entry", () => {
    expect(as("money:view", "billing:view").any).toBe(false);
    expect(canMakeEntry(() => false)).toBe(false);
  });
  it("customer payment alone is enough for the Money in tab", () => {
    expect(as("billing:payment").in).toBe(true);
    expect(as("billing:payment").fundIn).toBe(false);
  });
  it("only a person who may void is offered Undo", () => expect(as("money:add", "money:void").undo).toBe(true));
});

describe("rules", () => {
  it("editing a bill needs the bill permission, not just viewing", () => {
    expect(canOpen("/billing/bills/abc/edit", has("billing:view"))).toBe(false);
    expect(canOpen("/billing/bills/abc/edit", has("billing:bill"))).toBe(true);
    expect(canOpen("/billing/bills/abc", has("billing:view"))).toBe(true);
  });
  it("the desktop attendance page needs the attendance permission", () => {
    expect(canOpen("/payroll/attendance", has("payroll:view"))).toBe(false);
    expect(canOpen("/payroll/attendance", has("payroll:attendance"))).toBe(true);
  });
  it("the dashboard page needs the reports permission, not just module access", () => {
    expect(canOpen("/dashboard", has("money:view", "billing:view", "payroll:view"))).toBe(false);
    expect(canOpen("/dashboard", has("reports:org"))).toBe(true);
  });
  it("every permission named in the rules exists", async () => {
    const { PERMISSIONS } = await import("@/server/permissions");
    for (const p of ["/payroll", "/payroll/mark", "/payroll/attendance", "/payroll/workers/new", "/billing/customers/new", "/billing/challans/new", "/billing/bills/new", "/billing/bills/x/edit", "/money/move", "/billing", "/money", "/dashboard", "/settings/team", "/settings/roles", "/settings/firms", "/settings/business"]) {
      for (const need of permissionsFor(p)) expect(PERMISSIONS as readonly string[]).toContain(need);
    }
  });
});
