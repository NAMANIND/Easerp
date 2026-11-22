"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/shared/api-client";
import type { Account, Category, Contract, Fund, FundStatement, MoneySummary, Payable, Txn, TxnDetail } from "./types";

export const useMoneySummary = () => useQuery({ queryKey: ["money-summary"], queryFn: () => api.get<MoneySummary>("/api/v1/money/summary") });
export const useAccounts = () => useQuery({ queryKey: ["accounts"], queryFn: () => api.get<Account[]>("/api/v1/accounts"), staleTime: 300_000 });
export const useCategories = () => useQuery({ queryKey: ["categories"], queryFn: () => api.get<Category[]>("/api/v1/categories?sort=usage&active=true"), staleTime: 300_000 });
export const useTxns = (p: { direction?: string; chip?: string; q?: string }) => {
  const qs = new URLSearchParams({ limit: "50", ...Object.fromEntries(Object.entries(p).filter(([, v]) => v)) } as Record<string, string>);
  return useQuery({ queryKey: ["txns", p], queryFn: async () => (await api.list<Txn>(`/api/v1/txns?${qs}`)).items });
};
export const useFunds = (status: "active" | "finished") => useQuery({ queryKey: ["funds", status], queryFn: async () => (await api.list<Fund>(`/api/v1/funds?status=${status}&limit=100`)).items });
export const useFundStatement = (id: string) => useQuery({ queryKey: ["fund", id], queryFn: () => api.get<FundStatement>(`/api/v1/funds/${id}/statement`) });
export const useContracts = () => useQuery({ queryKey: ["contracts"], queryFn: async () => (await api.list<Contract>("/api/v1/contracts?status=ACTIVE&limit=100")).items, staleTime: 120_000 });
export const useTxnDetail = (id: string | null) => useQuery({ queryKey: ["txn", id], enabled: !!id, queryFn: () => api.get<TxnDetail>(`/api/v1/txns/${id}`) });
export const usePayables = () => useQuery({ queryKey: ["payables"], queryFn: async () => (await api.list<Payable>("/api/v1/payables?status=open&limit=100")).items });

/** Run a money write, then refresh everything that shows money. */
export function useMoneyMutation<TBody, TOut = unknown>(run: (b: TBody) => Promise<TOut>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: run,
    onSuccess: () => {
      for (const k of ["money-summary", "txns", "txn", "funds", "fund", "contracts", "payables", "accounts", "workers", "worker", "ledger", "payroll-due"]) qc.invalidateQueries({ queryKey: [k] });
    },
  });
}
