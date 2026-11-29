"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/shared/api-client";

export interface Role { id: string; name: string; permissions: string[]; isSystem: boolean; _count?: { memberships: number } }
export interface Member { id: string; status: "INVITED" | "ACTIVE" | "DISABLED"; /** Also a member of another business (so an owner here cannot reset their password). */ inOtherBusiness?: boolean; user: { id: string; name: string; email: string | null; phone: string | null }; role: { id: string; name: string }; /** true = this person has their own permission list instead of the role's template. */ customAccess?: boolean; customPermissions?: string[] }
export interface PendingInvite { id: string; email: string | null; phone: string | null; expiresAt: string; role: { name: string } }

export const useRoles = () => useQuery({ queryKey: ["roles"], queryFn: () => api.get<Role[]>("/api/v1/roles") });
export const useMembers = () => useQuery({ queryKey: ["members"], queryFn: () => api.get<{ members: Member[]; pendingInvites: PendingInvite[] }>("/api/v1/members") });

export const useDeleteInvite = () => useTeamMutation((id: string) => api.delete(`/api/v1/invites/${id}`));

export function useTeamMutation<TBody, TOut = unknown>(run: (b: TBody) => Promise<TOut>) {
  const qc = useQueryClient();
  return useMutation({ mutationFn: run, onSuccess: () => { for (const k of ["members", "roles"]) qc.invalidateQueries({ queryKey: [k] }); } });
}
