import { api } from "@/shared/api-client";
import { isoDate } from "@/shared/dates";
import { toPaise } from "@/shared/money";

type Funds = "auto" | "none" | { fundTxnId: string; amount: string }[];
interface Common { date?: string; note?: string }
/** Money in becomes a fund. A contract can be an existing one or a new name typed in the form. */
interface FundTag { contractId?: string; newContract?: string; fundName?: string }

/** What the New entry form can record. Each kind maps to one API call; all rules live server-side. */
export type EntryInput =
  | ({ kind: "EXPENSE"; amount: string; categoryId?: string; paidTo?: string; accountId: string; siteId?: string; payLater?: boolean; funds: Funds; /** Paid from one or more accounts, each traced to funds held in that account. Replaces accountId/funds. */ legs?: { accountId: string; amount: string; funds: Funds }[]; /** Photo of the bill (an attachment id). */ attachmentId?: string } & Common)
  | ({ kind: "WORKER_ADVANCE"; workerId: string; amount: string; accountId: string; siteId?: string; funds: Funds } & Common)
  | ({ kind: "WORKER_WAGES"; workerId: string; amount: string; accountId: string; siteId?: string; funds: Funds } & Common)
  | ({ kind: "WORKER_BONUS"; workerId: string; amount: string; accountId: string; siteId?: string; funds: Funds; bonusKind: "FESTIVAL" | "PERFORMANCE" | "ATTENDANCE" | "OTHER" } & Common)
  | ({ kind: "MONEY_IN"; amount: string; fundType: string; from?: string; accountId: string; reference?: string; /** Photo or document for this money (an attachment id). */ attachmentId?: string } & FundTag & Common)
  | ({ kind: "CUSTOMER_PAYMENT"; customerId: string; amount: string; mode: "CASH" | "UPI" | "BANK" | "CHEQUE"; accountId: string; reference?: string } & Pick<FundTag, "contractId" | "newContract"> & Common);

async function contractFor(t: Pick<FundTag, "contractId" | "newContract">) {
  if (t.contractId) return t.contractId;
  if (t.newContract?.trim()) return (await api.post<{ id: string }>("/api/v1/contracts", { name: t.newContract.trim() })).id;
  return undefined;
}

export async function submitEntry(e: EntryInput): Promise<{ undoTxnId?: string }> {
  const amount = toPaise(e.amount).toString();
  const date = e.date || isoDate();
  switch (e.kind) {
    case "EXPENSE":
      if (e.payLater) {
        await api.post("/api/v1/payables", { partyName: e.paidTo || "Supplier", amount, billDate: date, categoryId: e.categoryId, siteId: e.siteId, note: e.note, attachmentId: e.attachmentId });
        return {};
      }
      if (e.legs?.length) {
        return { undoTxnId: (await api.post<{ id: string }>("/api/v1/txns/split", { date, legs: e.legs, categoryId: e.categoryId, siteId: e.siteId, counterpartyName: e.paidTo, note: e.note, attachmentId: e.attachmentId })).id };
      }
      return { undoTxnId: (await api.post<{ id: string }>("/api/v1/txns", { direction: "OUT", amount, date, accountId: e.accountId, categoryId: e.categoryId, siteId: e.siteId, counterpartyName: e.paidTo, note: e.note, funds: e.funds, attachmentId: e.attachmentId })).id };
    case "WORKER_ADVANCE":
      await api.post(`/api/v1/workers/${e.workerId}/advances`, { amount, date, accountId: e.accountId, siteId: e.siteId, note: e.note, funds: e.funds });
      return {};
    case "WORKER_WAGES":
      await api.post(`/api/v1/workers/${e.workerId}/payouts`, { mode: "custom", amount, accountId: e.accountId, siteId: e.siteId, funds: e.funds });
      return {};
    case "WORKER_BONUS":
      // Handed over now: the bonus and its payout are one entry, so what the worker is owed is unchanged.
      await api.post(`/api/v1/workers/${e.workerId}/bonuses`, { amount, bonusKind: e.bonusKind, payNow: true, date, accountId: e.accountId, siteId: e.siteId, note: e.note, funds: e.funds });
      return {};
    case "MONEY_IN": {
      const contractId = await contractFor(e);
      return { undoTxnId: (await api.post<{ id: string }>("/api/v1/txns", { direction: "IN", amount, date, accountId: e.accountId, fundType: e.fundType, fundName: e.fundName || undefined, contractId, counterpartyName: e.from, reference: e.reference, note: e.note, attachmentId: e.attachmentId })).id };
    }
    case "CUSTOMER_PAYMENT": {
      const contractId = await contractFor(e);
      await api.post("/api/v1/payments", { customerId: e.customerId, amount, mode: e.mode, date, accountId: e.accountId, reference: e.reference, contractId, note: e.note });
      return {};
    }
  }
}
