import type { ModuleKey } from "@prisma/client";

/**
 * The full list of permissions. A permission is "<area>:<action>".
 * To add one: add it here, add it to the roles below that should have it, and use it in a route's `permission` option.
 */
export const PERMISSIONS = [
  // payroll
  "payroll:view", "payroll:attendance", "payroll:advance", "payroll:pay", "payroll:rates", "payroll:void",
  // billing
  "billing:view", "billing:challan", "billing:bill", "billing:payment", "billing:void",
  // money
  "money:view", "money:add", "money:receive", "money:transfer", "money:link", "money:void",
  // everything else
  "reports:org", "settings:edit", "users:manage",
] as const;

export type Permission = (typeof PERMISSIONS)[number];

/** Which module must be enabled for a permission area to work. Areas not listed are always on. */
export const AREA_MODULE: Record<string, ModuleKey> = {
  payroll: "PAYROLL",
  billing: "BILLING",
  money: "MONEY",
  reports: "REPORTS",
};

const all = [...PERMISSIONS];
const views = PERMISSIONS.filter((p) => p.endsWith(":view") || p === "reports:org");

/** Roles created for every new organization. The client's Owner can edit them later. */
export const SYSTEM_ROLES: Record<string, Permission[]> = {
  Owner: all,
  Accountant: all.filter((p) => p !== "settings:edit" && p !== "users:manage"),
  Supervisor: ["payroll:view", "payroll:attendance", "payroll:advance", "money:view", "money:add"],
  "Billing clerk": ["billing:view", "billing:challan", "billing:bill", "billing:payment", "money:view", "money:receive"],
  Viewer: views as Permission[],
};

export const OWNER_ROLE = "Owner";
