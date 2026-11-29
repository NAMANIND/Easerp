"use client";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/shared/api-client";
import type { BillFull, BillRow, BillingReport, BillingSummary, Challan, CustomerDetail, CustomerRow, PaymentRow, Statement } from "./types";

export const useBillingSummary = () => useQuery({ queryKey: ["billing-summary"], queryFn: () => api.get<BillingSummary>("/api/v1/billing/summary") });
export function useCustomers(p: { q: string; filter: string }) {
  // Pickers and the default list show working customers only. "all" shows everyone, "archived" only the archived ones.
  const active = p.filter === "all" ? null : p.filter === "archived" ? "false" : "true";
  const server = ["", "all", "active", "archived"].includes(p.filter) ? "" : p.filter;
  const qs = new URLSearchParams({ limit: "100", ...(p.q ? { q: p.q } : {}), ...(server ? { filter: server } : {}), ...(active ? { active } : {}) });
  return useQuery({ queryKey: ["customers", p], queryFn: async () => (await api.list<CustomerRow>(`/api/v1/customers?${qs}`)).items, placeholderData: keepPreviousData, staleTime: 30_000 });
}
export const useStatement = (id: string) => useQuery({ queryKey: ["statement", id], queryFn: () => api.get<Statement>(`/api/v1/customers/${id}/statement`) });
export const useChallans = (customerId: string | null, status?: string) =>
  useQuery({ queryKey: ["challans", customerId, status], enabled: !!customerId, queryFn: async () => (await api.list<Challan>(`/api/v1/challans?customerId=${customerId}&limit=100${status ? `&status=${status}` : ""}`)).items });
export interface CatalogItem { id: string; name: string; unit: string; defaultRate: string | null; hsn: string | null; gstRate: string | null }
export const useCatalog = () => useQuery({ queryKey: ["catalog"], queryFn: async () => (await api.list<CatalogItem>("/api/v1/catalog?active=true&limit=100")).items, staleTime: 300_000 });
export function useBillsList(p: { q?: string; paymentStatus?: string; customerId?: string }) {
  const qs = new URLSearchParams({ limit: "50", ...(p.q ? { q: p.q } : {}), ...(p.paymentStatus ? { paymentStatus: p.paymentStatus } : {}), ...(p.customerId ? { customerId: p.customerId } : {}) });
  return useQuery({ queryKey: ["bills-list", p], queryFn: async () => (await api.list<BillRow>(`/api/v1/bills?${qs}`)).items });
}
export const useBill = (id: string) => useQuery({ queryKey: ["bill", id], queryFn: () => api.get<BillFull>(`/api/v1/bills/${id}`) });
export const useCustomerDetail = (id: string) => useQuery({ queryKey: ["customer", id], queryFn: () => api.get<CustomerDetail>(`/api/v1/customers/${id}`) });
export const usePayments = (customerId: string) => useQuery({ queryKey: ["payments", customerId], queryFn: async () => (await api.list<PaymentRow>(`/api/v1/payments?customerId=${customerId}&limit=100`)).items });
export const useLastRates = (customerId: string | null) => useQuery({ queryKey: ["last-rates", customerId], enabled: !!customerId, queryFn: () => api.get<{ name: string; unit: string; rate: string }[]>(`/api/v1/customers/${customerId}/last-rates`) });
export const useBillingReport = (from: string, to: string) => useQuery({ queryKey: ["billing-report", from, to], placeholderData: keepPreviousData, queryFn: () => api.get<BillingReport>(`/api/v1/billing/report?from=${from}&to=${to}`) });
export const useBills = () => useQuery({ queryKey: ["bills"], queryFn: async () => (await api.list<BillRow>("/api/v1/bills?status=ACTIVE&limit=20")).items });

export function useBillingMutation<TBody, TOut = unknown>(run: (b: TBody) => Promise<TOut>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: run,
    onSuccess: () => {
      for (const k of ["billing-summary", "customers", "customer", "statement", "challans", "bills", "bills-list", "bill", "payments", "billing-report", "money-summary", "txns", "funds"]) qc.invalidateQueries({ queryKey: [k] });
    },
  });
}
