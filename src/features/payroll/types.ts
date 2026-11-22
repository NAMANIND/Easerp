/** Shapes returned by the Payroll API. Money fields are paise strings. */
export type PayCycle = "DAILY" | "WEEKLY" | "MONTHLY";
export type AttendanceStatus = "PRESENT" | "HALF" | "ABSENT" | "PENDING";

export interface WorkerSiteRef { siteId: string; siteName: string; cycle: PayCycle; ratePerDay: string }
export interface WorkerListItem {
  id: string; name: string; phone: string | null; leftOn: string | null;
  sites: WorkerSiteRef[]; balance: string; upcoming: string; toPayNow: string;
}
export interface WorkerDetail extends WorkerListItem {
  address: string | null; joinedOn: string | null; payMode: string | null; notes: string | null;
  advancesSinceLastPayout: string;
  sites: (WorkerSiteRef & { id: string; active: boolean })[];
}
export interface DueSummary { totalToPay: string; advancesOut: string; workers: Pick<WorkerListItem, "id" | "name" | "phone" | "leftOn" | "balance" | "upcoming" | "toPayNow">[] }

export type LedgerType = "EARNING" | "BONUS" | "CASH_RETURNED" | "CORRECTION" | "ADVANCE" | "PAYOUT";
export interface LedgerEntry { id: string; type: LedgerType; amount: string; date: string; note: string | null; bonusKind: string | null; voidedAt: string | null; voidReason: string | null; balanceAfter: string }
export interface Ledger { openingBalance: string; entries: LedgerEntry[]; summary: { balance: string; upcoming: string; toPayNow: string; suggested: { due: string; full: string } } }

export interface AttendanceRow {
  workerId: string; name: string; phone: string | null; cycle: PayCycle; assigned: boolean; ratePerDay: string | null;
  status: AttendanceStatus | null; overtimeHours: number; note: string | null; amount: string | null;
  yesterday: AttendanceStatus | null; doubleSiteWarning: boolean;
}
export interface AttendanceDay { siteId: string; date: string; workers: AttendanceRow[]; summary: { present: number; half: number; absent: number; pending: number; unmarked: number; wages: string } }
export interface Site { id: string; name: string }
