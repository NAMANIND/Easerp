"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/shared/api-client";

export interface StaffRow { id: string; active: boolean; mfaEnabled: boolean; createdAt: string; user: { id: string; name: string; email: string } }

export const useStaff = () => useQuery({ queryKey: ["admin-staff"], queryFn: () => api.get<StaffRow[]>("/api/admin/admins") });

export function useAddStaff() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: (b: { name: string; email: string; password: string }) => api.post("/api/admin/admins", b), onSuccess: () => qc.invalidateQueries({ queryKey: ["admin-staff"] }) });
}
export function useSetStaffActive() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: (v: { id: string; active: boolean }) => api.patch(`/api/admin/admins/${v.id}`, { active: v.active }), onSuccess: () => qc.invalidateQueries({ queryKey: ["admin-staff"] }) });
}
export function useResetStaffPassword() {
  return useMutation({ mutationFn: (v: { id: string; password: string }) => api.post(`/api/admin/admins/${v.id}/password`, { password: v.password }) });
}
