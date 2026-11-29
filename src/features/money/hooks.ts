"use client";
import { useMutation, useQuery, useQueryClient, keepPreviousData } from "@tanstack/react-query";
import { api } from "@/shared/api-client";
import type { Account, Category, Contract, ContractDetail, Fund, FundStatement, LinkType, MoneyReport, MoneySummary, Payable, PayableDetail, Txn, TxnDetail, TxnFilters } from "./types";

export const useMoneySummary = () => useQuery({ queryKey: ["money-summary"], queryFn: () => api.get<MoneySummary>("/api/v1/money/summary") });
export const useAccounts = () => useQuery({ queryKey: ["accounts"], queryFn: () => api.get<Account[]>("/api/v1/accounts?active=true"), staleTime: 300_000 });
/** Every account, including hidden ones (Settings). */
export const useAllAccounts = () => useQuery({ queryKey: ["accounts", "all"], queryFn: () => api.get<Account[]>("/api/v1/accounts") });
export const useCategories = () => useQuery({ queryKey: ["categories"], queryFn: () => api.get<Category[]>("/api/v1/categories?sort=usage&active=true"), staleTime: 300_000 });
/** Every category, including hidden ones (Settings). */
export const useAllCategories = () => useQuery({ queryKey: ["categories", "all"], queryFn: () => api.get<Category[]>("/api/v1/categories") });
export const useLinkTypes = () => useQuery({ queryKey: ["link-types"], queryFn: () => api.get<LinkType[]>("/api/v1/link-types") });
export const useTxns = (p: TxnFilters) => {
  const qs = new URLSearchParams({ limit: "50", ...Object.fromEntries(Object.entries(p).filter(([, v]) => v)) } as Record<string, string>);
  return useQuery({ queryKey: ["txns", p], queryFn: async () => (await api.list<Txn>(`/api/v1/txns?${qs}`)).items });
};
export const useFunds = (status: "all" | "active" | "finished") => useQuery({ queryKey: ["funds", status], placeholderData: keepPreviousData, queryFn: async () => (await api.list<Fund>(`/api/v1/funds?status=${status}&limit=100`)).items });
export const useFundStatement = (id: string) => useQuery({ queryKey: ["fund", id], queryFn: () => api.get<FundStatement>(`/api/v1/funds/${id}/statement`) });
export const useContracts = () => useQuery({ queryKey: ["contracts"], queryFn: async () => (await api.list<Contract>("/api/v1/contracts?status=ACTIVE&limit=100")).items, staleTime: 120_000 });
export const useTxnDetail = (id: string | null) => useQuery({ queryKey: ["txn", id], enabled: !!id, queryFn: () => api.get<TxnDetail>(`/api/v1/txns/${id}`) });
export const useAllContracts = () => useQuery({ queryKey: ["contracts", "all"], queryFn: async () => (await api.list<Contract>("/api/v1/contracts?limit=100")).items });
export const useContract = (id: string) => useQuery({ queryKey: ["contract", id], queryFn: () => api.get<ContractDetail>(`/api/v1/contracts/${id}`) });
export const usePayable = (id: string) => useQuery({ queryKey: ["payable", id], queryFn: () => api.get<PayableDetail>(`/api/v1/payables/${id}`) });
export const useMoneyReport = (from: string, to: string) => useQuery({ queryKey: ["money-report", from, to], placeholderData: keepPreviousData, queryFn: () => api.get<MoneyReport>(`/api/v1/money/report?from=${from}&to=${to}`) });
export const usePayables = (status: "open" | "paid" | "all" = "open") => useQuery({ queryKey: ["payables", status], placeholderData: keepPreviousData, queryFn: async () => (await api.list<Payable>(`/api/v1/payables?status=${status}&limit=100`)).items });

/** Run a money write, then refresh everything that shows money. */
export function useMoneyMutation<TBody, TOut = unknown>(run: (b: TBody) => Promise<TOut>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: run,
    onSuccess: () => {
      for (const k of ["money-summary", "money-report", "txns", "txn", "funds", "fund", "contracts", "contract", "payables", "payable", "accounts", "categories", "link-types", "workers", "worker", "ledger", "payroll-due"]) qc.invalidateQueries({ queryKey: [k] });
    },
  });
}
