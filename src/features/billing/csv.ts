import { fetchAllPages } from "@/shared/csv";
import { qs } from "@/ui/desktop/paging";
import type { BillRow, Challan, CustomerRow, PaymentRow } from "./types";

const rupees = (p: string) => (Number(p) / 100).toFixed(2);
const day = (d: string) => d.slice(0, 10);

/** Everything matching the filters on screen, ready for a CSV (amounts in plain rupees). */
export async function billsCsv(p: { q?: string; paymentStatus?: string; customerId?: string }) {
  const all = await fetchAllPages<BillRow>((cursor) => `/api/v1/bills?${qs({ limit: "100", q: p.q, paymentStatus: p.paymentStatus, customerId: p.customerId, cursor })}`);
  return { header: ["Bill", "Customer", "Date", "Due", "Status", "Total", "Outstanding"], rows: all.map((b) => [b.number, b.customer.name, day(b.date), day(b.dueDate), b.status === "VOID" ? "Deleted" : b.payment?.status ?? "", rupees(b.total), b.payment && b.status === "ACTIVE" ? rupees(b.payment.outstanding) : "0.00"]) };
}
export async function customersCsv(p: { q: string; filter: string }) {
  const all = await fetchAllPages<CustomerRow>((cursor) => `/api/v1/customers?${qs({ limit: "100", q: p.q, filter: ["", "all", "active", "archived"].includes(p.filter) ? "" : p.filter, active: p.filter === "all" ? "" : p.filter === "archived" ? "false" : "true", cursor })}`);
  return { header: ["Name", "Phone", "GSTIN", "Due", "Credit", "Overdue", "Unbilled"], rows: all.map((c) => [c.name, c.phone ?? "", c.gstin ?? "", rupees(c.balance), rupees(c.credit), rupees(c.overdueTotal), rupees(c.unbilledTotal)]) };
}
export async function paymentsCsv(p: { customerId?: string; from?: string; to?: string }) {
  const all = await fetchAllPages<PaymentRow>((cursor) => `/api/v1/payments?${qs({ limit: "100", customerId: p.customerId, from: p.from, to: p.to, cursor })}`);
  return { header: ["Date", "Customer", "Mode", "Reference", "Amount", "Status"], rows: all.map((x) => [day(x.date), x.customer.name, x.mode, x.reference ?? "", rupees(x.amount), x.voidedAt ? "Deleted" : "OK"]) };
}
export async function challansCsv(p: { status?: string; customerId?: string }) {
  const all = await fetchAllPages<Challan>((cursor) => `/api/v1/challans?${qs({ limit: "100", status: p.status, customerId: p.customerId, cursor })}`);
  return { header: ["Book no.", "Bill no.", "Customer", "Date", "Status", "Total"], rows: all.map((c) => [c.bookNo, c.billNo, c.customer.name, day(c.date), c.status === "VOID" ? "Deleted" : c.status, rupees(c.total)]) };
}
