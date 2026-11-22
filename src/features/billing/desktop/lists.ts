"use client";
import { qs, useCursorList } from "@/ui/desktop/paging";
import type { BillRow, Challan, CustomerRow } from "../types";
import type { PaymentRow } from "../types";

/** Cursor-paged lists for the desktop Billing tables. Each key starts with the name the shared mutations invalidate. */
export const useCustomerPages = (p: { q: string; filter: string }) =>
  useCursorList<CustomerRow>(["customers", "pages", p], (cursor) => `/api/v1/customers?${qs({ limit: "50", q: p.q, filter: p.filter, cursor })}`);

export const useBillPages = (p: { q?: string; paymentStatus?: string; customerId?: string }) =>
  useCursorList<BillRow>(["bills", "pages", p], (cursor) => `/api/v1/bills?${qs({ limit: "50", q: p.q, paymentStatus: p.paymentStatus, customerId: p.customerId, cursor })}`);

export const useChallanPages = (p: { status?: string; customerId?: string }) =>
  useCursorList<Challan>(["challans", "pages", p], (cursor) => `/api/v1/challans?${qs({ limit: "50", status: p.status, customerId: p.customerId, cursor })}`);

export const usePaymentPages = (p: { customerId?: string; from?: string; to?: string }) =>
  useCursorList<PaymentRow>(["payments", "pages", p], (cursor) => `/api/v1/payments?${qs({ limit: "50", customerId: p.customerId, from: p.from, to: p.to, cursor })}`);
