/** Shapes returned by /api/admin. */
export interface AdminMe { id: string; name: string; email: string; adminId: string; mfaEnabled: boolean; backupCodesLeft: number }
export interface OrgRow {
  id: string; name: string; slug: string; status: "ACTIVE" | "SUSPENDED" | "ARCHIVED"; createdAt: string;
  isPrimary: boolean;
  client: { id: string; name: string; maxFirms: number; firms: { status: string }[] } | null;
  plan: { id: string; name: string; code: string } | null; _count: { memberships: number; sites: number };
}
export interface AuditRow { id: string; orgId: string | null; actorUserId: string | null; actorIsAdmin: boolean; action: string; entityType: string; entityId: string | null; reason: string | null; createdAt: string; after: unknown; before: unknown }
export interface PlanRow { id: string; code: string; name: string; maxUsers: number | null; maxSites: number | null; modules: string[]; note: string | null; active: boolean; _count: { orgs: number } }
export interface Stats { orgs: { active: number; suspended: number; archived: number; newThisMonth: number }; users: number; planMix: { planId: string | null; orgs: number }[] }
export const MODULES = [["PAYROLL", "Payroll"], ["BILLING", "Billing"], ["MONEY", "Expenses & money"], ["REPORTS", "Reports"]] as const;
