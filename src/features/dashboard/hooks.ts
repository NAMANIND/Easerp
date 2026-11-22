"use client";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/shared/api-client";
import { isoDate } from "@/shared/dates";

export type RangeKey = "7d" | "30d" | "90d" | "12m";
type P = string; // paise as a string

export interface DashboardData {
  range: { key: RangeKey; granularity: "day" | "month"; start: string; end: string };
  money: null | {
    series: { date: string; in: P; out: P; balance: P }[];
    totals: { in: P; out: P }; previous: { in: P; out: P }; balance: P;
    byCategory: { name: string; amount: P }[];
  };
  billing: null | { series: { date: string; sales: P; collected: P }[]; totals: { sales: P; collected: P }; previous: { sales: P; collected: P } };
  payroll: null | { series: { date: string; earned: P }[]; total: P; previous: P; bySite: { name: string; amount: P }[] };
}

/** Chart data for the dashboard, for the chosen period (ending on the user's today). */
export const useDashboardSeries = (range: RangeKey) =>
  useQuery({ queryKey: ["dashboard-series", range], queryFn: () => api.get<DashboardData>(`/api/v1/reports/dashboard?range=${range}&to=${isoDate()}`), staleTime: 60_000, placeholderData: (prev) => prev });
