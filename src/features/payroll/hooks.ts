"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/shared/api-client";
import type { AttendanceDay, DueSummary, Ledger, Site, WorkerDetail, WorkerListItem } from "./types";

export const useSites = () => useQuery({ queryKey: ["sites"], queryFn: async () => (await api.list<Site>("/api/v1/sites?active=true&limit=100")).items });
export const useDue = () => useQuery({ queryKey: ["payroll-due"], queryFn: () => api.get<DueSummary>("/api/v1/payroll/due") });

export function useWorkers(opts: { q: string; filter: string }) {
  const qs = new URLSearchParams({ filter: opts.filter, limit: "100", ...(opts.q ? { q: opts.q } : {}) });
  return useQuery({ queryKey: ["workers", opts], queryFn: async () => (await api.list<WorkerListItem>(`/api/v1/workers?${qs}`)).items });
}
export const useWorker = (id: string) => useQuery({ queryKey: ["worker", id], queryFn: () => api.get<WorkerDetail>(`/api/v1/workers/${id}`) });
export const useLedger = (id: string) => useQuery({ queryKey: ["ledger", id], queryFn: () => api.get<Ledger>(`/api/v1/workers/${id}/ledger`) });
export const useAttendanceDay = (siteId: string | null, date: string) =>
  useQuery({ queryKey: ["attendance", siteId, date], enabled: !!siteId, queryFn: () => api.get<AttendanceDay>(`/api/v1/attendance?siteId=${siteId}&date=${date}`) });

/** POST/PUT helper that refreshes every payroll list afterwards. */
export function usePayrollMutation<TBody, TOut = unknown>(run: (body: TBody) => Promise<TOut>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: run,
    onSuccess: () => {
      for (const key of ["workers", "worker", "ledger", "payroll-due", "attendance"]) qc.invalidateQueries({ queryKey: [key] });
    },
  });
}
