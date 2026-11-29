"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ApiError } from "@/shared/api-client";
import type { ClientPerson, FirmRow, FirmTeam, FirmsResponse, InviteResult } from "./types";

export const useFirms = () => useQuery({ queryKey: ["firms"], queryFn: () => api.get<FirmsResponse>("/api/v1/firms") });
export const useFirmTeam = (id: string) => useQuery({ queryKey: ["firm-team", id], queryFn: () => api.get<FirmTeam>(`/api/v1/firms/${id}/team`), retry: false });
export const useClientPeople = (enabled = true) => useQuery({ queryKey: ["firm-people"], enabled, queryFn: () => api.get<ClientPerson[]>("/api/v1/firms/people"), retry: false });

/** A message from an API error for a toast (the first field message wins). */
export const errMsg = (e: unknown, fallback = "Something went wrong") => (e instanceof ApiError ? (e.fields ? Object.values(e.fields)[0]! : e.message) : fallback);
export const isDenied = (e: unknown) => e instanceof ApiError && e.status === 403;

/**
 * Every screen is scoped to one firm, so switching means: tell the server, clear everything cached,
 * and load the app fresh from Home.
 */
export function useSwitchFirm() {
  const qc = useQueryClient();
  return async (firmId: string) => {
    await api.post("/api/v1/switch-org", { orgId: firmId });
    qc.clear();
    window.location.assign("/");
  };
}

function useFirmMutation<TBody, TOut = unknown>(run: (b: TBody) => Promise<TOut>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: run,
    onSuccess: () => { for (const k of ["firms", "firm-team", "firm-people", "me"]) qc.invalidateQueries({ queryKey: [k] }); },
  });
}

export const useCreateFirm = () => useFirmMutation((name: string) => api.post<FirmRow>("/api/v1/firms", { name }));
export const useRenameFirm = (id: string) => useFirmMutation((name: string) => api.patch(`/api/v1/firms/${id}`, { name }));
export const useAddFirmMember = (firmId: string) => useFirmMutation((b: { userId: string; roleId: string }) => api.post(`/api/v1/firms/${firmId}/members`, b));
export const useUpdateFirmMember = (firmId: string) => useFirmMutation((b: { memberId: string; roleId?: string; status?: "ACTIVE" | "DISABLED" }) => api.patch(`/api/v1/firms/${firmId}/members/${b.memberId}`, { roleId: b.roleId, status: b.status }));
export const useDeleteFirmInvite = (firmId: string) => useFirmMutation((inviteId: string) => api.delete(`/api/v1/firms/${firmId}/invites/${inviteId}`));
export const useInviteToFirm = (firmId: string) => useFirmMutation((b: { email?: string; phone?: string; roleId: string }) => api.post<InviteResult>(`/api/v1/firms/${firmId}/invites`, b));

/** "email or phone" typed into one box becomes the right field. */
export const contactBody = (contact: string) => (contact.includes("@") ? { email: contact.trim() } : { phone: contact.trim() });
