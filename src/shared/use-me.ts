"use client";
import { useQuery } from "@tanstack/react-query";
import { api } from "./api-client";

export interface Me {
  user: { id: string; name: string; email: string | null; phone: string | null };
  org: { id: string; name: string; slug: string };
  /** Every firm this person can switch into. */
  orgs: { id: string; name: string; isPrimary: boolean; clientId: string }[];
  /** The firm they are working in right now. */
  firm: { id: string; isPrimary: boolean; clientId: string; roleName: string };
  permissions: string[];
  modules: ("PAYROLL" | "BILLING" | "MONEY" | "REPORTS")[];
  readOnly: boolean;
  impersonating: boolean;
}

/** The signed-in user, org, permissions and enabled modules. Cached app-wide. */
export function useMe() {
  const q = useQuery({ queryKey: ["me"], queryFn: () => api.get<Me>("/api/v1/me") });
  return { ...q, can: (p: string) => !!q.data?.permissions.includes(p), hasModule: (m: Me["modules"][number]) => !!q.data?.modules.includes(m) };
}
