"use client";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { api } from "@/shared/api-client";
import { useDebounced } from "@/shared/use-debounced";

export type SearchKind = "customer" | "bill" | "challan" | "worker" | "site" | "contract" | "fund" | "payable" | "txn";
export interface SearchHit { id: string; kind: SearchKind; title: string; subtitle: string; href: string }
export interface SearchGroup { kind: SearchKind; label: string; hits: SearchHit[] }

/** Search every area the signed-in role can open. Waits for typing to pause; always asks the server so new records show up. */
export function useGlobalSearch(text: string) {
  const q = useDebounced(text.trim(), 250);
  const ready = q.length >= 2;
  const query = useQuery({
    queryKey: ["search", q], enabled: ready, placeholderData: keepPreviousData, staleTime: 5_000,
    queryFn: () => api.get<SearchGroup[]>(`/api/v1/search?q=${encodeURIComponent(q)}`),
  });
  const waiting = text.trim().length >= 2 && (q !== text.trim() || query.isFetching);
  return { groups: ready ? query.data : undefined, loading: waiting && !query.data, ready };
}
