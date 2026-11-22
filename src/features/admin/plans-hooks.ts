"use client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/shared/api-client";

export interface PlanInput { code?: string; name: string; maxUsers: number | null; maxSites: number | null; modules: string[]; note: string | null; active?: boolean }

/** Create or update a plan, then refresh the plan list and the overview numbers. */
export function useSavePlan(editingId: string | null) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: PlanInput) => {
      if (!editingId) return api.post("/api/admin/plans", body);
      const { code: _code, ...rest } = body;
      return api.patch(`/api/admin/plans/${editingId}`, rest);
    },
    onSuccess: () => { for (const k of ["admin-plans", "admin-stats"]) qc.invalidateQueries({ queryKey: [k] }); },
  });
}
