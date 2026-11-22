"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/shared/api-client";
import type { BillRow, BillingSummary, Challan, CustomerRow, Statement } from "./types";

export const useBillingSummary = () => useQuery({ queryKey: ["billing-summary"], queryFn: () => api.get<BillingSummary>("/api/v1/billing/summary") });
export function useCustomers(p: { q: string; filter: string }) {
  const qs = new URLSearchParams({ limit: "100", ...(p.q ? { q: p.q } : {}), ...(p.filter ? { filter: p.filter } : {}) });
  return useQuery({ queryKey: ["customers", p], queryFn: async () => (await api.list<CustomerRow>(`/api/v1/customers?${qs}`)).items });
}
export const useStatement = (id: string) => useQuery({ queryKey: ["statement", id], queryFn: () => api.get<Statement>(`/api/v1/customers/${id}/statement`) });
export const useChallans = (customerId: string | null, status?: string) =>
  useQuery({ queryKey: ["challans", customerId, status], enabled: !!customerId, queryFn: async () => (await api.list<Challan>(`/api/v1/challans?customerId=${customerId}&limit=100${status ? `&status=${status}` : ""}`)).items });
export interface CatalogItem { id: string; name: string; unit: string; defaultRate: string | null; hsn: string | null; gstRate: string | null }
export const useCatalog = () => useQuery({ queryKey: ["catalog"], queryFn: async () => (await api.list<CatalogItem>("/api/v1/catalog?active=true&limit=100")).items, staleTime: 300_000 });
export const useBills = () => useQuery({ queryKey: ["bills"], queryFn: async () => (await api.list<BillRow>("/api/v1/bills?status=ACTIVE&limit=20")).items });

export function useBillingMutation<TBody, TOut = unknown>(run: (b: TBody) => Promise<TOut>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: run,
    onSuccess: () => {
      for (const k of ["billing-summary", "customers", "statement", "challans", "bills", "money-summary", "txns", "funds"]) qc.invalidateQueries({ queryKey: [k] });
    },
  });
}
