"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/shared/api-client";

export interface Settings {
  legalName: string | null; gstin: string | null; pan: string | null; stateCode: string | null; address: string | null;
  phone: string | null; email: string | null; bankDetails: string | null; upiId: string | null; logoId: string | null; signatureId: string | null;
  weekEndDay: number; hoursPerDay: number; overtimeMultiplier: string; defaultPayMode: "CASH" | "UPI" | "BANK" | "CHEQUE";
  defaultCreditDays: number; defaultTemplate: "classic" | "modern" | "compact"; accentColor: string; defaultTaxRate: string | null;
  billTerms: string | null; billFooter: string | null; billDeclaration: string | null; showUpiQr: boolean;
}
export interface Numbering { id: string; key: "BILL" | "PAYSLIP"; prefix: string; next: number; padding: number; resetYearly: boolean }

export const useSettings = () => useQuery({ queryKey: ["settings"], queryFn: () => api.get<Settings>("/api/v1/settings"), staleTime: 60_000 });
export const useNumbering = () => useQuery({ queryKey: ["numbering"], queryFn: () => api.get<Numbering[]>("/api/v1/settings/numbering") });

export function useSaveSettings() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (patch: Partial<Record<keyof Settings, unknown>>) => api.patch<Settings>("/api/v1/settings", patch),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["settings"] }),
  });
}
