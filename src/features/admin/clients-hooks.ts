"use client";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/shared/api-client";
import { firmLimit } from "@/shared/firms";

export interface ClientFirmRow { id: string; name: string; slug: string; status: "ACTIVE" | "SUSPENDED" | "ARCHIVED"; isPrimary: boolean; plan: { name: string } | null; _count: { memberships: number } }
export interface ClientRow { id: string; name: string; maxFirms: number; createdAt: string; firms: ClientFirmRow[] }

/** Firms that count toward the limit (archived ones free their place), mirroring the server. */
export const firmsUsed = (c: { firms: { status: string }[] }) => c.firms.filter((f) => f.status !== "ARCHIVED").length;
export const clientLimit = (c: Pick<ClientRow, "maxFirms">) => firmLimit(c.maxFirms);
export const clientFull = (c: ClientRow) => firmsUsed(c) >= clientLimit(c);

export function useClientsList(q: string) {
  return useInfiniteQuery({
    queryKey: ["admin-clients", "list", q],
    initialPageParam: "" as string,
    queryFn: ({ pageParam }) => {
      const qs = new URLSearchParams({ limit: "20", ...(q ? { q } : {}), ...(pageParam ? { cursor: pageParam } : {}) });
      return api.list<ClientRow>(`/api/admin/clients?${qs}`);
    },
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
}

/** Clients for a picker (searchable on the server). */
export const useClientOptions = (q: string) => useQuery({ queryKey: ["admin-clients", "options", q], queryFn: async () => (await api.list<ClientRow>(`/api/admin/clients?limit=50${q ? `&q=${encodeURIComponent(q)}` : ""}`)).items });
export const useClient = (id: string) => useQuery({ queryKey: ["admin-client", id], enabled: !!id, queryFn: () => api.get<ClientRow>(`/api/admin/clients/${id}`) });

export function useClientMutation<TBody, TOut = unknown>(run: (b: TBody) => Promise<TOut>) {
  const qc = useQueryClient();
  return useMutation({ mutationFn: run, onSuccess: () => { for (const k of ["admin-clients", "admin-client", "admin-orgs", "admin-org", "admin-audit"]) qc.invalidateQueries({ queryKey: [k] }); } });
}
