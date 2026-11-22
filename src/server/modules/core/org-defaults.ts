import type { ModuleKey, Prisma } from "@prisma/client";
import { SYSTEM_ROLES } from "../../permissions";

export const ALL_MODULES: ModuleKey[] = ["PAYROLL", "BILLING", "MONEY", "REPORTS"];

const CATEGORIES = [
  "Materials", "Fuel", "Transport", "Rent", "Tools & repairs", "Food & tea", "Electricity", "Other",
];

/**
 * Everything a brand-new organization needs to be usable. Runs inside the create-org transaction.
 * Returns the Owner role id so the caller can attach the first member/invite.
 */
export async function seedOrganization(
  tx: Prisma.TransactionClient,
  orgId: string,
  modules: ModuleKey[],
  profile: Partial<Prisma.OrgSettingsUncheckedCreateInput> = {},
) {
  await tx.orgSettings.create({ data: { ...profile, orgId } });
  await tx.orgModule.createMany({
    data: ALL_MODULES.map((module) => ({ orgId, module, enabled: modules.includes(module) })),
  });

  let ownerRoleId = "";
  for (const [name, permissions] of Object.entries(SYSTEM_ROLES)) {
    const role = await tx.role.create({ data: { orgId, name, permissions, isSystem: true } });
    if (name === "Owner") ownerRoleId = role.id;
  }

  await tx.linkType.createMany({
    data: [
      { orgId, name: "Paid from", tracksAmount: true, isSystem: true },
      { orgId, name: "Refund of", isSystem: true },
      { orgId, name: "Related to", isSystem: true },
    ],
  });
  await tx.category.createMany({
    data: [
      ...CATEGORIES.map((name, i) => ({ orgId, name, position: i })),
      { orgId, name: "Payroll", position: 99, isSystem: true },
    ],
  });
  await tx.moneyAccount.create({ data: { orgId, name: "Cash in hand", kind: "CASH" } });
  await tx.numberSeries.createMany({
    data: [
      { orgId, key: "BILL", prefix: "INV-", padding: 4 },
      { orgId, key: "PAYSLIP", prefix: "PS-", padding: 4 },
    ],
  });
  return { ownerRoleId };
}
