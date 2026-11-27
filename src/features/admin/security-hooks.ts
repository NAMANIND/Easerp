"use client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/shared/api-client";

export interface MfaSetup { secret: string; otpauthUrl: string; qrDataUrl: string }

/** Two-step sign-in for the signed-in staff member. Each call refreshes the 'me' query so the badges update. */
export function useMfaSetup() {
  return useMutation({ mutationFn: () => api.post<MfaSetup>("/api/admin/me/mfa/setup") });
}
export function useMfaEnable() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: (code: string) => api.post<{ backupCodes: string[] }>("/api/admin/me/mfa/enable", { code }), onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin-me"] }); qc.invalidateQueries({ queryKey: ["admin-staff"] }); } });
}
export function useMfaDisable() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: (v: { password: string; code: string }) => api.post("/api/admin/me/mfa/disable", v), onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin-me"] }); qc.invalidateQueries({ queryKey: ["admin-staff"] }); } });
}

export function useChangeOwnPassword() {
  return useMutation({ mutationFn: (v: { currentPassword: string; newPassword: string }) => api.post<{ signedOutElsewhere: number }>("/api/admin/me/password", v) });
}
