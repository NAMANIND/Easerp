/** Shapes returned by the Billing API. Money fields are paise strings. */
export interface Aging { notDue: string; d1to15: string; d16to30: string; d30plus: string }
export interface CustomerRow {
  id: string; name: string; phone: string | null; gstin: string | null; active?: boolean; balance: string; credit: string;
  unbilledTotal: string; unbilledCount: number; overdueTotal: string; aging: Aging;
}
export interface StatementEntry { date: string; createdAt: string | null; kind: "opening" | "challan" | "bill" | "payment"; id: string | null; label: string; debit: string; credit: string; balance: string }
export interface Statement extends Omit<CustomerRow, "id" | "name" | "phone" | "gstin"> { customer: { id: string; name: string; phone: string | null; gstin: string | null }; entries: StatementEntry[] }
export interface Challan { id: string; bookNo: string; billNo: string; date: string; createdAt: string; status: "OPEN" | "BILLED" | "PAPER_ONLY" | "VOID"; total: string; customer: { id: string; name: string } }
export interface PaymentState { paid: string; outstanding: string; status: "paid" | "partial" | "unpaid"; daysOverdue: number }
export interface BillRow { id: string; customerId: string; number: string; type: "GST_INVOICE" | "SIMPLE"; date: string; createdAt: string; dueDate: string; total: string; status: "ACTIVE" | "VOID"; customer: { id: string; name: string }; payment: PaymentState | null }
export interface BillingSummary {
  sales: { total: string; bills: number }; collected: { total: string; payments: number };
  outstanding: string; advanceCredit: string; overdue: string; unbilledChallans: { total: string; count: number }; customersWithDues: number;
}

export interface PaymentRow {
  id: string; amount: string; mode: string; date: string; createdAt: string; reference: string | null; voidedAt: string | null; voidReason: string | null;
  fundId: string | null; customer: { id: string; name: string };
}
export interface CustomerDetail {
  id: string; name: string; phone: string | null; address: string | null; gstin: string | null; stateCode: string | null; pan: string | null;
  creditDays: number | null; openingBalance: string; notes: string | null; active?: boolean;
}
export interface BillFull {
  id: string; customerId: string; number: string; type: "GST_INVOICE" | "SIMPLE"; date: string; createdAt: string; dueDate: string; status: "ACTIVE" | "VOID";
  taxMode: "NONE" | "CGST_SGST" | "IGST"; placeOfSupply: string | null; reverseCharge: boolean; poNo: string | null; vehicleNo: string | null; ewayBillNo: string | null;
  shipToSnapshot?: { name: string; address?: string | null; gstin?: string | null; stateCode?: string | null } | null;
  templateKey: string; accentColor: string; mergeItems: boolean; discountPct: string | null; discountAmt: string; extraCharges: { label: string; amount: string; gstRate: number | null }[] | null;
  roundOff: string; subtotal: string; total: string; notes: string | null; terms: string | null;
  customer: { id: string; name: string };
  items: { id: string; description: string; hsn: string | null; qty: string; unit: string; rate: string; discountPct: string | null; gstRate: string | null; amount: string }[];
  challans: { id: string }[];
}
export interface BillPreviewResult {
  taxMode: "NONE" | "CGST_SGST" | "IGST"; placeOfSupply: string | null; supplierStateCode: string | null; rule: string;
  subtotal: string; discountAmt: string; taxableValue: string; cgst: string; sgst: string; igst: string; roundOff: string; total: string; amountInWords: string;
}
export interface PaymentPreviewResult { clears: { label: string; amount: string; outstandingBefore: string; outstandingAfter: string; clearsFully: boolean }[]; advanceCredit: string }
export interface BillingReport {
  period: { from: string; to: string };
  sales: { total: string; taxable: string; gst: string; bills: number }; gst: { cgst: string; sgst: string; igst: string };
  collected: { total: string; payments: number }; outstanding: string; overdue: string;
  byCustomer: { customerId: string; name: string; total: string; bills: number }[]; topItems: { name: string; qty: number; amount: string }[];
  aging: Aging & { total: string };
}
