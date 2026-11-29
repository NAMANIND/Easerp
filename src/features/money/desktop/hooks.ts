"use client";
import { useInfiniteQuery, useQuery, keepPreviousData } from "@tanstack/react-query";
import { api, type Paged } from "@/shared/api-client";
import type { Payable, Txn, TxnFilters } from "../types";

const qs = (p: Record<string, string | undefined>) => new URLSearchParams(Object.entries(p).filter(([, v]) => v) as [string, string][]).toString();

export interface DeskTxnFilters extends TxnFilters { voided?: "include" | "exclude" | "only" }

/** Transactions with cursor paging ("Load more"). */
export function useTxnPages(f: DeskTxnFilters) {
  return useInfiniteQuery({
    queryKey: ["txns", "pages", f],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => api.list<Txn>(`/api/v1/txns?${qs({ limit: "50", cursor: pageParam, ...f })}`),
    getNextPageParam: (last: Paged<Txn>) => last.nextCursor ?? undefined,
  });
}

/** Fetch every transaction matching the filters (for CSV export). Capped so it can never run away. */
export async function fetchAllTxns(f: DeskTxnFilters, cap = 5000): Promise<Txn[]> {
  const rows: Txn[] = [];
  let cursor: string | undefined;
  do {
    const page = await api.list<Txn>(`/api/v1/txns?${qs({ limit: "100", cursor, ...f })}`);
    rows.push(...page.items);
    cursor = page.nextCursor ?? undefined;
  } while (cursor && rows.length < cap);
  return rows;
}

export const usePayablesBy = (status: "open" | "paid" | "all") =>
  useQuery({ queryKey: ["payables", status], placeholderData: keepPreviousData, queryFn: async () => (await api.list<Payable>(`/api/v1/payables?status=${status}&limit=100`)).items });
