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
  advancesSinceLastPayout: string; lastPayoutDate: string | null;
  sites: (WorkerSiteRef & { id: string; active: boolean })[];
}
export interface DueSummary { totalToPay: string; advancesOut: string; workers: Pick<WorkerListItem, "id" | "name" | "phone" | "leftOn" | "balance" | "upcoming" | "toPayNow">[] }

export type LedgerType = "EARNING" | "BONUS" | "CASH_RETURNED" | "CORRECTION" | "ADVANCE" | "PAYOUT";
export interface LedgerEntry { id: string; type: LedgerType; payoutId: string | null; txnId: string | null; amount: string; date: string; createdAt: string; note: string | null; bonusKind: string | null; voidedAt: string | null; voidReason: string | null; balanceAfter: string }
export interface Ledger { openingBalance: string; entries: LedgerEntry[]; summary: { balance: string; upcoming: string; toPayNow: string; suggested: { due: string; full: string } } }

export interface AttendanceRow {
  workerId: string; name: string; phone: string | null; cycle: PayCycle; assigned: boolean; ratePerDay: string | null; siteRatePerDay: string | null;
  status: AttendanceStatus | null; overtimeHours: number; note: string | null; amount: string | null;
  yesterday: AttendanceStatus | null; doubleSiteWarning: boolean;
}
export interface AttendanceDay { siteId: string; date: string; workers: AttendanceRow[]; summary: { present: number; half: number; absent: number; pending: number; unmarked: number; wages: string } }
export interface Site { id: string; name: string }

export interface MonthDay { date: string; siteId: string; siteName: string; status: AttendanceStatus; overtimeHours: number; note: string | null; amount: string }
export interface WorkerMonth {
  month: string; daysInMonth: number; days: MonthDay[]; sites: { siteId: string; siteName: string; cycle: PayCycle }[];
  lastPayoutDate: string | null; totals: { daysWorked: number; earned: string };
}
export interface SiteOverview { siteId: string; siteName: string; assigned: number; marked: number; unmarked: number; present: number; half: number; absent: number; wages: string; done: boolean }
export interface Overview { date: string; sites: SiteOverview[]; sitesDone: number; sitesTotal: number }

export interface SheetData {
  siteId: string; month: string | null; from: string; to: string; /** Every day shown, oldest first. */ dates: string[]; daysInMonth: number;
  workers: { workerId: string; name: string; days: Record<string, { status: AttendanceStatus; amount: string }>; daysWorked: number; earned: string }[];
}

export interface Slip {
  id: string; slipNo: string; date: string; createdAt: string; mode: string; note: string | null; voided: boolean;
  worker: { id: string; name: string; phone: string | null };
  business: { name: string; address: string | null; phone: string | null };
  openingBalance: string; balanceBefore: string; amountPaid: string; balanceAfter: string;
  lines: (LedgerEntry & { balanceAfter: string })[];
}

export interface SummaryReport {
  from: string; to: string;
  workers: { workerId: string; name: string; days: number; earned: string; bonus: string; advances: string; paid: string; adjustments: string; balance: string }[];
  totals: { earned: string; bonus: string; advances: string; paid: string };
  costPerSite: { siteId: string; siteName: string; amount: string }[];
}
