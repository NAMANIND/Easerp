import { z } from "zod";
import { pageQuery } from "../../http/pagination";

/** Money on the wire: integer paise as a string ("250000") or a whole number. Becomes bigint. */
export const paise = z.union([z.string().regex(/^-?\d+$/, "Whole paise only"), z.number().int()]).transform((v) => BigInt(v));
export const positivePaise = paise.refine((v) => v > 0n, "Must be greater than zero");

const id = z.string().min(1);
const date = z.coerce.date();
const optionalText = (max: number) => z.string().max(max).nullish();
const counterpartyType = z.enum(["worker", "customer", "supplier"]);
const fundType = z.enum(["CUSTOMER_PAYMENT", "PROJECT_ADVANCE", "LOAN", "OWNER_MONEY", "REFUND", "OTHER"]);

/** Explicit split chosen by the user: pay this expense from these funds (fund = the money-in txn id). */
export const fundSplit = z.union([
  z.literal("auto"),
  z.literal("none"),
  z.array(z.object({ fundTxnId: id, amount: positivePaise })).min(1),
]);

// ── accounts ────────────────────────────────────────────────────────────────
export const listAccountsQuery = z.object({ active: z.enum(["true", "false"]).optional() });
export const createAccountBody = z.object({
  name: z.string().min(1).max(60),
  kind: z.enum(["CASH", "BANK", "WALLET"]),
  openingBalance: paise.optional(),
});
export const updateAccountBody = z.object({ name: z.string().min(1).max(60), active: z.boolean(), openingBalance: paise }).partial();

// ── categories ──────────────────────────────────────────────────────────────
export const listCategoriesQuery = z.object({ sort: z.enum(["position", "usage"]).default("position"), active: z.enum(["true", "false"]).optional() });
export const createCategoryBody = z.object({ name: z.string().min(1).max(60), parentId: id.nullish(), position: z.number().int().optional() });
export const updateCategoryBody = z.object({ name: z.string().min(1).max(60), parentId: id.nullable(), position: z.number().int(), active: z.boolean() }).partial();

// ── contracts ───────────────────────────────────────────────────────────────
export const listContractsQuery = pageQuery.extend({ status: z.enum(["ACTIVE", "CLOSED"]).optional(), q: z.string().optional() });
export const createContractBody = z.object({ name: z.string().min(1).max(100), customerId: id.nullish(), siteId: id.nullish() });
export const updateContractBody = z.object({ name: z.string().min(1).max(100), status: z.enum(["ACTIVE", "CLOSED"]), customerId: id.nullable(), siteId: id.nullable() }).partial();

// ── transactions ────────────────────────────────────────────────────────────
export const listTxnsQuery = pageQuery.extend({
  direction: z.enum(["IN", "OUT", "TRANSFER"]).optional(),
  from: date.optional(),
  to: date.optional(),
  q: z.string().optional(),
  categoryId: id.optional(),
  siteId: id.optional(),
  accountId: id.optional(),
  contractId: id.optional(),
  /** OUT chips: traced | partly | untraced.  IN chip: balance_left. */
  chip: z.enum(["traced", "partly", "untraced", "balance_left"]).optional(),
  voided: z.enum(["include", "exclude", "only"]).default("include"),
});

const commonTxn = {
  amount: positivePaise,
  date,
  accountId: id,
  siteId: id.nullish(),
  contractId: id.nullish(),
  counterpartyName: optionalText(120),
  counterpartyType: counterpartyType.nullish(),
  counterpartyId: id.nullish(),
  reference: optionalText(100),
  note: optionalText(500),
  attachmentId: id.nullish(),
  categoryId: id.nullish(),
};

export const createTxnBody = z.discriminatedUnion("direction", [
  z.object({ direction: z.literal("IN"), ...commonTxn, fundType, fundName: optionalText(80) }).strict(),
  z.object({ direction: z.literal("OUT"), ...commonTxn, funds: fundSplit.default("auto") }).strict(),
]);
/** One payment from several accounts: each leg is paid from one account and traced to funds held in that account. */
export const createSplitTxnBody = z.object({
  date,
  siteId: id.nullish(),
  contractId: id.nullish(),
  counterpartyName: optionalText(120),
  counterpartyType: counterpartyType.nullish(),
  counterpartyId: id.nullish(),
  reference: optionalText(100),
  note: optionalText(500),
  attachmentId: id.nullish(),
  categoryId: id.nullish(),
  legs: z.array(z.object({ accountId: id, amount: positivePaise, funds: fundSplit.default("auto") })).min(1).max(8),
}).strict();
export const voidBody = z.object({ reason: z.string().min(3).max(300) });

export const createTransferBody = z.object({
  amount: positivePaise,
  date,
  fromAccountId: id,
  toAccountId: id,
  note: optionalText(300),
});

// ── funds ───────────────────────────────────────────────────────────────────
export const listFundsQuery = pageQuery.extend({
  status: z.enum(["active", "finished", "all"]).default("active"),
  contractId: id.optional(),
});
export const updateFundBody = z.object({ name: z.string().max(80).nullable(), contractId: id.nullable() }).partial();

// ── link types and links ────────────────────────────────────────────────────
export const createLinkTypeBody = z.object({ name: z.string().min(1).max(60), tracksAmount: z.boolean().default(false) });
export const updateLinkTypeBody = z.object({ name: z.string().min(1).max(60), active: z.boolean(), tracksAmount: z.boolean() }).partial();

export const createLinkBody = z.object({
  parentTxnId: id,
  childTxnId: id,
  linkTypeId: id,
  amount: positivePaise.optional(),
  note: optionalText(300),
});
export const listLinksQuery = z.object({ txnId: id });
export const voidLinkBody = z.object({ reason: z.string().max(300).optional() });

// ── payables ────────────────────────────────────────────────────────────────
export const listPayablesQuery = pageQuery.extend({
  status: z.enum(["open", "paid", "all"]).default("open"),
  q: z.string().optional(),
});
export const createPayableBody = z.object({
  partyName: z.string().min(1).max(120),
  amount: positivePaise,
  billDate: date,
  dueDate: date.nullish(),
  categoryId: id.nullish(),
  siteId: id.nullish(),
  attachmentId: id.nullish(),
  note: optionalText(500),
});
export const payPayableBody = z.object({
  amount: positivePaise,
  date,
  accountId: id,
  funds: fundSplit.default("auto"),
  reference: optionalText(100),
  note: optionalText(300),
});

// ── edit a transaction ──────────────────────────────────────────────────────
/** Non-linked details only. `amount` and `date` are checked against links in the service. */
export const updateTxnBody = z.object({
  note: optionalText(500),
  categoryId: id.nullable(),
  counterpartyName: optionalText(120),
  siteId: id.nullable(),
  reference: optionalText(100),
  date,
  amount: positivePaise,
}).partial().strict();

// ── report ──────────────────────────────────────────────────────────────────
export const moneyReportQuery = z.object({ from: date.optional(), to: date.optional() });
