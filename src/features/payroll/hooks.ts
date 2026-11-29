"use client";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/shared/api-client";
import type { AttendanceDay, DueSummary, Ledger, Overview, SheetData, Site, Slip, SummaryReport, WorkerDetail, WorkerListItem, WorkerMonth } from "./types";

export const useSites = () => useQuery({ queryKey: ["sites"], queryFn: async () => (await api.list<Site>("/api/v1/sites?active=true&limit=100")).items });
export const useDue = () => useQuery({ queryKey: ["payroll-due"], queryFn: () => api.get<DueSummary>("/api/v1/payroll/due") });

export function useWorkers(opts: { q: string; filter: string; siteId?: string }) {
  const qs = new URLSearchParams({ filter: opts.filter, limit: "100", ...(opts.q ? { q: opts.q } : {}), ...(opts.siteId ? { siteId: opts.siteId } : {}) });
  return useQuery({ queryKey: ["workers", opts], queryFn: async () => (await api.list<WorkerListItem>(`/api/v1/workers?${qs}`)).items, placeholderData: keepPreviousData, staleTime: 30_000 });
}
export const useWorker = (id: string) => useQuery({ queryKey: ["worker", id], queryFn: () => api.get<WorkerDetail>(`/api/v1/workers/${id}`) });
export function useLedger(id: string, range: { from?: string; to?: string } = {}) {
  const qs = new URLSearchParams({ ...(range.from ? { from: range.from } : {}), ...(range.to ? { to: range.to } : {}) }).toString();
  return useQuery({ queryKey: ["ledger", id, range], queryFn: () => api.get<Ledger>(`/api/v1/workers/${id}/ledger${qs ? `?${qs}` : ""}`) });
}
export const useWorkerMonth = (id: string, month: string) => useQuery({ queryKey: ["worker-month", id, month], queryFn: () => api.get<WorkerMonth>(`/api/v1/workers/${id}/attendance?month=${month}`) });
export const useOverview = (date: string) => useQuery({ queryKey: ["overview", date], queryFn: () => api.get<Overview>(`/api/v1/attendance/overview?date=${date}`) });
export const useSheet = (siteId: string | null, from: string, to: string) => useQuery({ queryKey: ["sheet", siteId, from, to], enabled: !!siteId && from <= to, placeholderData: keepPreviousData, queryFn: () => api.get<SheetData>(`/api/v1/attendance/sheet?siteId=${siteId}&from=${from}&to=${to}`) });
export const useSlip = (id: string) => useQuery({ queryKey: ["slip", id], queryFn: () => api.get<Slip>(`/api/v1/payroll/payouts/${id}`) });
export const usePayrollSummary = (from: string, to: string) => useQuery({ queryKey: ["payroll-summary", from, to], placeholderData: keepPreviousData, queryFn: () => api.get<SummaryReport>(`/api/v1/payroll/summary?from=${from}&to=${to}`) });
export const useAttendanceDay = (siteId: string | null, date: string) =>
  useQuery({ queryKey: ["attendance", siteId, date], enabled: !!siteId, queryFn: () => api.get<AttendanceDay>(`/api/v1/attendance?siteId=${siteId}&date=${date}`) });

/** POST/PUT helper that refreshes every payroll list afterwards. */
export function usePayrollMutation<TBody, TOut = unknown>(run: (body: TBody) => Promise<TOut>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: run,
    onSuccess: () => {
      for (const key of ["workers", "worker", "ledger", "payroll-due", "attendance", "worker-month", "overview", "sheet", "payroll-summary", "slip", "money-summary", "txns", "funds"]) qc.invalidateQueries({ queryKey: [key] });
    },
  });
}
