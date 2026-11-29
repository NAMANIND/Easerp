/** Shapes returned by the Money API. Money fields are paise strings. */
export interface Account { id: string; name: string; kind: "CASH" | "BANK" | "WALLET"; balance: string; openingBalance?: string; active?: boolean }
export interface Category { id: string; name: string; isSystem: boolean; active?: boolean }
export interface MoneySummary {
  accounts: Account[]; cash: string; bank: string; wallet: string;
  funds: { active: number; remaining: string };
  payables: { open: number; outstanding: string; overdue: number };
  untraced: { count: number; amount: string };
  today: { in: string; out: string };
}
export interface Txn {
  id: string; direction: "IN" | "OUT" | "TRANSFER"; amount: string; date: string; /** When it was saved. */ createdAt: string; note: string | null;
  counterpartyName: string | null; source: "MANUAL" | "PAYROLL" | "BILLING" | "PAYABLE" | "TRANSFER";
  voidedAt: string | null; voidReason: string | null;
  account: { id: string; name: string }; toAccount: { id: string; name: string } | null; category: { id: string; name: string } | null;
  fund: { name: string | null; type: string } | null;
  /** Null for rows that are not traced money (e.g. transfers). */
  derived: { traced: string; tracedStatus: "TRACED" | "PARTLY" | "NOT_TRACED" | "BALANCE_LEFT" | "FULLY_SPENT" | string } | null;
}
export interface Fund {
  id: string; txnId: string; name: string | null; type: string; finished: boolean; spent: string; remaining: string; spentPct: number;
  contract: { id: string; name: string } | null;
  txn: { amount: string; date: string; createdAt: string; counterpartyName: string | null; account: { id: string; name: string } };
}
export interface FundStatement { fund: { id: string; name: string | null; type: string; contract: { id: string; name: string } | null }; source: Fund["txn"] & { id: string }; received: string; spent: string; remaining: string; spentPct: number; expenses: { id: string; amount: string; amountFromFund: string | null; date: string; createdAt: string; counterpartyName: string | null; category: { name: string } | null; note: string | null }[]; untraced: { count: number; amount: string } }
export interface Payable { id: string; partyName: string; amount: string; billDate: string; dueDate: string | null; status: "OPEN" | "PARTIAL" | "PAID" | "VOID"; paid: string; remaining: string; ageDays: number; overdue: boolean; category: { name: string } | null }

export const FUND_TYPES = [
  ["CUSTOMER_PAYMENT", "Customer payment"], ["PROJECT_ADVANCE", "Project advance"], ["LOAN", "Loan"],
  ["OWNER_MONEY", "Owner's money"], ["REFUND", "Refund"], ["OTHER", "Other"],
] as const;
export const fundTypeLabel = (t: string) => FUND_TYPES.find(([v]) => v === t)?.[1] ?? t;

export interface Contract { id: string; name: string; status?: "ACTIVE" | "CLOSED"; received: string; spent: string; left: string }
export interface TxnDetail extends Txn {
  amount: string; contractId: string | null; siteId: string | null;
  payable: { id: string; partyName: string } | null;
  groupId?: string | null;
  /** Other parts of the same payment when it was taken from several accounts. */
  group?: { id: string; amount: string; voidedAt: string | null; account: { id: string; name: string } }[];
  asParent: { id: string; voidedAt: string | null }[];
  asChild: { id: string; amount: string | null; voidedAt: string | null; parent: { id: string; counterpartyName: string | null; fund: { id: string; name: string | null } | null }; linkType: { name: string } }[];
}

export interface LinkType { id: string; name: string; tracksAmount: boolean; isSystem: boolean; active: boolean }
export interface ContractDetail {
  contract: { id: string; name: string; status: "ACTIVE" | "CLOSED"; customer: { id: string; name: string } | null; site: { id: string; name: string } | null };
  received: string; spent: string; left: string;
  funds: { id: string; txnId: string; name: string | null; type: string; date: string; amount: string; voided: boolean; spent: string; remaining: string; finished: boolean }[];
  spentByCategory: { categoryId: string | null; name: string; spent: string }[];
  expenses: { linkId: string; fundTxnId: string; amountFromFund: string | null; id: string; date: string; createdAt: string; amount: string; note: string | null; counterpartyName: string | null; category: { id: string; name: string } | null }[];
}
export interface PayableDetail extends Payable {
  note: string | null; site: { name: string } | null;
  payments: { id: string; date: string; createdAt: string; amount: string; reference: string | null; note: string | null; voidedAt: string | null; account: { id: string; name: string } }[];
}
export interface RankRow { key: string | null; name: string; amount: string }
export interface MoneyReport {
  period: { from: string; to: string };
  in: string; out: string; net: string; counts: { in: number; out: number };
  byCategory: RankRow[]; bySite: RankRow[]; byPayee: RankRow[];
  contracts: { id: string; name: string; received: string; spent: string; left: string }[];
  funds: { id: string; name: string | null; type: string; contract: string | null; date: string; amount: string; spent: string; remaining: string; spentPct: number }[];
  traced: string;
  untraced: { count: number; amount: string; items: { id: string; date: string; createdAt: string; amount: string; counterpartyName: string | null; category: { name: string } | null }[] };
  payables: { count: number; outstanding: string; overdue: number; items: { id: string; partyName: string; remaining: string; ageDays: number; overdue: boolean }[] };
}
export interface TxnFilters { direction?: string; chip?: string; q?: string; from?: string; to?: string; categoryId?: string; accountId?: string; siteId?: string }
