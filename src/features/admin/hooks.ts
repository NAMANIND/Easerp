"use client";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/shared/api-client";
import type { AdminMe, AuditRow, OrgRow, PlanRow, Stats } from "./types";

export const useAdminMe = () => useQuery({ queryKey: ["admin-me"], queryFn: () => api.get<AdminMe>("/api/admin/me"), retry: false, staleTime: 300_000 });
export const useStats = () => useQuery({ queryKey: ["admin-stats"], queryFn: () => api.get<Stats>("/api/admin/stats") });
export const usePlans = () => useQuery({ queryKey: ["admin-plans"], queryFn: () => api.get<PlanRow[]>("/api/admin/plans") });
export const useRecentOrgs = (limit = 6) => useQuery({ queryKey: ["admin-orgs", "recent", limit], queryFn: async () => (await api.list<OrgRow>(`/api/admin/orgs?limit=${limit}`)).items });
export const useRecentAudit = (limit = 8) => useQuery({ queryKey: ["admin-audit", "recent", limit], queryFn: async () => (await api.list<AuditRow>(`/api/admin/audit?limit=${limit}`)).items });
