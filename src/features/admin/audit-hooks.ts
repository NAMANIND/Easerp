"use client";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { api } from "@/shared/api-client";
import type { OrgRow } from "./types";

export interface AuditEntry {
  id: string; orgId: string | null; actorUserId: string | null; actorIsAdmin: boolean; action: string; entityType: string; entityId: string | null;
  reason: string | null; createdAt: string; before: unknown; after: unknown;
  org: { id: string; name: string; slug: string } | null; actor: { id: string; name: string; email: string | null } | null;
}
export interface AuditFilters { orgId: string; action: string; entityType: string }

/** Audit entries, newest first, loaded a page at a time. */
export function useAuditLog(f: AuditFilters) {
  const qs = (cursor?: string | null) => new URLSearchParams({ limit: "30", ...(f.orgId && { orgId: f.orgId }), ...(f.action && { action: f.action }), ...(f.entityType && { entityType: f.entityType }), ...(cursor && { cursor }) }).toString();
  return useInfiniteQuery({
    queryKey: ["admin-audit", f],
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) => api.list<AuditEntry>(`/api/admin/audit?${qs(pageParam)}`),
    getNextPageParam: (last) => last.nextCursor,
  });
}

export const useOrgOptions = () => useQuery({ queryKey: ["admin-orgs", "options"], queryFn: async () => (await api.list<OrgRow>("/api/admin/orgs?limit=100")).items, staleTime: 120_000 });

/** "org.suspend" → "Organization suspended". Unknown actions fall back to a tidied version. */
const LABELS: Record<string, string> = {
  "admin.login": "Staff signed in", "admin.mfa.enable": "Two-step sign-in turned on", "admin.mfa.disable": "Two-step sign-in turned off", "admin.mfa.failed": "Wrong two-step code", "admin.mfa.backup_used": "Backup code used", "admin.password_reset": "Staff password reset", "org.archive": "Organization archived", "org.restore": "Organization restored", "admin.create": "Staff added", "admin.activate": "Staff reactivated", "admin.deactivate": "Staff deactivated",
  "org.create": "Organization created", "org.update": "Organization edited", "org.suspend": "Organization suspended", "org.reactivate": "Organization reactivated", "org.archived": "Organization archived",
  "org.modules.update": "Modules changed", "org.settings.update": "Settings edited (support)", "org.invite": "Owner invite issued",
  "impersonation.start": "Started viewing as organization", "impersonation.end": "Stopped viewing as organization",
  "plan.create": "Plan created", "plan.update": "Plan edited", "invite.accept": "Invite accepted", "invite.create": "Invite created",
  "settings.update": "Settings changed", "site.create": "Site added", "site.update": "Site edited", "role.create": "Role created", "role.update": "Role edited", "member.update": "Member changed",
};
export const actionLabel = (a: string) => LABELS[a] ?? a.replace(/[._]/g, " ").replace(/^\w/, (c) => c.toUpperCase());
export const ENTITY_TYPES = ["organization", "org_settings", "plan", "platform_admin", "user", "invite", "membership", "role", "site", "worker", "customer", "bill", "payment", "money_txn"] as const;
