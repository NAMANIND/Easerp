import { describe, expect, it } from "vitest";
import { canMakeEntry, canOpen, permissionsFor } from "./access";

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
