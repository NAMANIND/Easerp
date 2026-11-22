/** Shapes returned by the Money API. Money fields are paise strings. */
export interface Account { id: string; name: string; kind: "CASH" | "BANK" | "WALLET"; balance: string }
export interface Category { id: string; name: string; isSystem: boolean }
export interface MoneySummary {
  accounts: Account[]; cash: string; bank: string; wallet: string;
  funds: { active: number; remaining: string };
  payables: { open: number; outstanding: string; overdue: number };
  untraced: { count: number; amount: string };
  today: { in: string; out: string };
}
export interface Txn {
  id: string; direction: "IN" | "OUT" | "TRANSFER"; amount: string; date: string; note: string | null;
  counterpartyName: string | null; source: "MANUAL" | "PAYROLL" | "BILLING" | "PAYABLE" | "TRANSFER";
  voidedAt: string | null; voidReason: string | null;
  account: { id: string; name: string }; toAccount: { id: string; name: string } | null; category: { id: string; name: string } | null;
  fund: { name: string | null; type: string } | null;
  derived: { traced: string; tracedStatus: "TRACED" | "PARTLY" | "NOT_TRACED" | "BALANCE_LEFT" | "FULLY_SPENT" | string };
}
export interface Fund {
  id: string; txnId: string; name: string | null; type: string; finished: boolean; spent: string; remaining: string; spentPct: number;
  contract: { id: string; name: string } | null;
  txn: { amount: string; date: string; counterpartyName: string | null; account: { name: string } };
}
export interface FundStatement { fund: { id: string; name: string | null; type: string; contract: { id: string; name: string } | null }; source: Fund["txn"]; received: string; spent: string; remaining: string; spentPct: number; expenses: { id: string; amount: string; date: string; counterpartyName: string | null; category: { name: string } | null; note: string | null }[]; untraced: { count: number; amount: string } }
export interface Payable { id: string; partyName: string; amount: string; billDate: string; dueDate: string | null; status: "OPEN" | "PARTIAL" | "PAID" | "VOID"; paid: string; remaining: string; ageDays: number; overdue: boolean; category: { name: string } | null }

export const FUND_TYPES = [
  ["CUSTOMER_PAYMENT", "Customer payment"], ["PROJECT_ADVANCE", "Project advance"], ["LOAN", "Loan"],
  ["OWNER_MONEY", "Owner's money"], ["REFUND", "Refund"], ["OTHER", "Other"],
] as const;
export const fundTypeLabel = (t: string) => FUND_TYPES.find(([v]) => v === t)?.[1] ?? t;

export interface Contract { id: string; name: string; received: string; spent: string; left: string }
export interface TxnDetail extends Txn {
  amount: string; contractId: string | null; siteId: string | null;
  asChild: { id: string; amount: string | null; voidedAt: string | null; parent: { id: string; counterpartyName: string | null; fund: { id: string; name: string | null } | null }; linkType: { name: string } }[];
}
