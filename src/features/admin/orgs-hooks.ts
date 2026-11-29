"use client";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/shared/api-client";
import type { AuditRow, OrgRow } from "./types";

export interface OrgSettingsFull {
  legalName: string | null; gstin: string | null; pan: string | null; stateCode: string | null; address: string | null; phone: string | null; email: string | null;
  bankDetails: string | null; upiId: string | null; weekEndDay: number; hoursPerDay: number; overtimeMultiplier: string; defaultPayMode: string;
  defaultCreditDays: number; defaultTemplate: string; accentColor: string; defaultTaxRate: string | null; billTerms: string | null; billFooter: string | null; billDeclaration: string | null; showUpiQr?: boolean;
}
export interface ClientFirm { id: string; name: string; slug: string; status: "ACTIVE" | "SUSPENDED" | "ARCHIVED"; isPrimary: boolean }
export interface OrgDetail extends Omit<OrgRow, "_count" | "plan" | "client"> {
  client: { id: string; name: string; maxFirms: number; firms: ClientFirm[] } | null;
  planId: string | null; suspendedAt: string | null; suspendReason: string | null;
  plan: { id: string; name: string; code: string; maxUsers: number | null; maxSites: number | null; modules: string[] } | null;
  modules: { module: string; enabled: boolean }[]; settings: OrgSettingsFull | null;
  _count: { memberships: number; sites: number; workers: number; customers: number };
}
export interface OrgMembers {
  members: { id: string; status: "INVITED" | "ACTIVE" | "DISABLED"; user: { id: string; name: string; email: string | null; phone: string | null; active: boolean }; role: { name: string } }[];
  pendingInvites: { id: string; email: string | null; phone: string | null; expiresAt: string; role: { name: string } }[];
}
export interface OwnerInvite { token: string; url: string; expiresInDays: number; /** The owner already has an Easerp login (no password is set; they sign in with it). */ existing?: boolean }

export interface OrgFilters { q: string; status: string; planId: string }

/** Organizations list with cursor "Load more". */
export function useOrgsList(f: OrgFilters) {
  return useInfiniteQuery({
    queryKey: ["admin-orgs", "list", f],
    initialPageParam: "" as string,
    queryFn: ({ pageParam }) => {
      const qs = new URLSearchParams({ limit: "20", ...(f.q ? { q: f.q } : {}), ...(f.status ? { status: f.status } : {}), ...(f.planId ? { planId: f.planId } : {}), ...(pageParam ? { cursor: pageParam } : {}) });
      return api.list<OrgRow>(`/api/admin/orgs?${qs}`);
    },
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
}

export const useOrg = (id: string) => useQuery({ queryKey: ["admin-org", id], queryFn: () => api.get<OrgDetail>(`/api/admin/orgs/${id}`) });
export const useOrgMembers = (id: string) => useQuery({ queryKey: ["admin-org-members", id], queryFn: () => api.get<OrgMembers>(`/api/admin/orgs/${id}/members`) });
export const useOrgAudit = (id: string) => useQuery({ queryKey: ["admin-org-audit", id], queryFn: async () => (await api.list<AuditRow>(`/api/admin/audit?orgId=${id}&limit=50`)).items });

/** Run an admin write, then refresh everything about orgs. */
export function useOrgMutation<TBody, TOut = unknown>(run: (b: TBody) => Promise<TOut>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: run,
    onSuccess: () => { for (const k of ["admin-orgs", "admin-org", "admin-org-members", "admin-org-audit", "admin-stats", "admin-audit", "admin-clients", "admin-client"]) qc.invalidateQueries({ queryKey: [k] }); },
  });
}
