/** Shapes returned by the Billing API. Money fields are paise strings. */
export interface Aging { notDue: string; d1to15: string; d16to30: string; d30plus: string }
export interface CustomerRow {
  id: string; name: string; phone: string | null; gstin: string | null; balance: string; credit: string;
  unbilledTotal: string; unbilledCount: number; overdueTotal: string; aging: Aging;
}
export interface StatementEntry { date: string; kind: "opening" | "challan" | "bill" | "payment"; id: string | null; label: string; debit: string; credit: string; balance: string }
export interface Statement extends Omit<CustomerRow, "id" | "name" | "phone" | "gstin"> { customer: { id: string; name: string; phone: string | null; gstin: string | null }; entries: StatementEntry[] }
export interface Challan { id: string; bookNo: string; billNo: string; date: string; status: "OPEN" | "BILLED" | "PAPER_ONLY" | "VOID"; total: string; customer: { id: string; name: string } }
export interface BillRow { id: string; number: string; type: "GST_INVOICE" | "SIMPLE"; date: string; dueDate: string; total: string; status: "ACTIVE" | "VOID"; customer: { id: string; name: string } }
export interface BillingSummary {
  sales: { total: string; bills: number }; collected: { total: string; payments: number };
  outstanding: string; advanceCredit: string; overdue: string; unbilledChallans: { total: string; count: number }; customersWithDues: number;
}
