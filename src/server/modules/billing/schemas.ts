import { z } from "zod";
import { pageQuery } from "../../http/pagination";

/** Money on the wire: integer paise as a string ("250000") or number. */
export const paise = z
  .union([z.string().regex(/^\d+$/, "Amount in paise, digits only"), z.number().int().nonnegative()])
  .transform((v) => BigInt(v));
/** Quantity: up to 3 decimals, kept as a string so no float maths happens. */
export const qty = z
  .union([z.string(), z.number()])
  .transform(String)
  .refine((v) => /^\d+(\.\d{1,3})?$/.test(v) && Number(v) > 0, "Quantity must be positive, up to 3 decimals");
const pct = z.number().min(0).max(100);
const date = z.coerce.date();
const payMode = z.enum(["CASH", "UPI", "BANK", "CHEQUE"]);

// ── customers ───────────────────────────────────────────────────────────────
const gstin = z.string().length(15).transform((s) => s.toUpperCase());
export const customerFields = z.object({
  name: z.string().min(1).max(150),
  phone: z.string().max(20).nullish(),
  address: z.string().max(500).nullish(),
  gstin: gstin.nullish(),
  stateCode: z.string().length(2).nullish(),
  pan: z.string().length(10).nullish(),
  creditDays: z.number().int().min(0).max(365).nullish(),
  openingBalance: paise.optional(),
  notes: z.string().max(1000).nullish(),
});
export const createCustomerBody = customerFields;
export const updateCustomerBody = customerFields.partial().extend({ active: z.boolean().optional() });
export const listCustomersQuery = pageQuery.extend({
  q: z.string().optional(),
  /** dues = owes money, overdue = has overdue dues, unbilled = has open challans. */
  filter: z.enum(["dues", "overdue", "unbilled"]).optional(),
  active: z.enum(["true", "false"]).optional(),
});
export const statementQuery = z.object({ from: date.optional() });

// ── catalog ─────────────────────────────────────────────────────────────────
export const createCatalogBody = z.object({
  name: z.string().min(1).max(150),
  unit: z.string().max(20).default("pcs"),
  defaultRate: paise.nullish(),
  hsn: z.string().max(10).nullish(),
  gstRate: pct.nullish(),
});
export const updateCatalogBody = createCatalogBody.partial().extend({ active: z.boolean().optional() });
export const listCatalogQuery = pageQuery.extend({ q: z.string().optional(), active: z.enum(["true", "false"]).optional() });

// ── challans ────────────────────────────────────────────────────────────────
const challanItem = z.object({
  name: z.string().min(1).max(200),
  qty,
  unit: z.string().max(20).default("pcs"),
  rate: paise,
  /** Optional: defaults to qty × rate. */
  amount: paise.optional(),
});
export const createChallanBody = z
  .object({
    customerId: z.string().min(1),
    bookNo: z.string().min(1).max(30),
    billNo: z.string().min(1).max(30),
    date,
    items: z.array(challanItem).min(1).max(100).optional(),
    /** Fast path: amount only, no item lines. */
    amountOnly: paise.optional(),
    paperOnly: z.boolean().default(false),
    note: z.string().max(500).nullish(),
    attachmentId: z.string().nullish(),
    /** Money received at the same time as the challan. */
    receivedNow: z.object({ amount: paise, mode: payMode, accountId: z.string() }).optional(),
  })
  .refine((b) => b.items || b.amountOnly, "Give item lines or an amount");
export const listChallansQuery = pageQuery.extend({
  customerId: z.string().optional(),
  status: z.enum(["OPEN", "BILLED", "PAPER_ONLY", "VOID"]).optional(),
  from: date.optional(),
  to: date.optional(),
});
export const nextNumberQuery = z.object({ bookNo: z.string().optional() });
export const voidBody = z.object({ reason: z.string().min(3).max(300) });

// ── bills ───────────────────────────────────────────────────────────────────
export const billItem = z.object({
  description: z.string().min(1).max(300),
  hsn: z.string().max(10).nullish(),
  qty,
  unit: z.string().max(20).default("pcs"),
  rate: paise,
  discountPct: pct.nullish(),
  gstRate: pct.nullish(),
});
const extraCharge = z.object({ label: z.string().min(1).max(80), amount: paise, gstRate: pct.nullish() });
const party = z.object({ name: z.string().max(150), address: z.string().max(500).nullish(), gstin: z.string().max(15).nullish(), stateCode: z.string().max(2).nullish() });

export const billOptions = z.object({
  date: date.optional(),
  dueDate: date.optional(),
  /** GST state code of the place of supply. Defaults to the buyer's state, then the supplier's. */
  placeOfSupply: z.string().length(2).nullish(),
  reverseCharge: z.boolean().optional(),
  poNo: z.string().max(40).nullish(),
  vehicleNo: z.string().max(20).nullish(),
  ewayBillNo: z.string().max(20).nullish(),
  shipTo: party.nullish(),
  templateKey: z.enum(["classic", "modern", "compact"]).optional(),
  accentColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  mergeItems: z.boolean().optional(),
  discountPct: pct.nullish(),
  discountAmt: paise.nullish(),
  extraCharges: z.array(extraCharge).max(10).optional(),
  roundOff: z.boolean().optional(),
  includePreviousBalance: z.boolean().optional(),
  notes: z.string().max(1000).nullish(),
  terms: z.string().max(2000).nullish(),
});

export const createBillBody = billOptions
  .extend({
    customerId: z.string().min(1),
    type: z.enum(["GST_INVOICE", "SIMPLE"]).default("GST_INVOICE"),
    /** Unbilled challans to turn into this bill. */
    challanIds: z.array(z.string()).max(200).optional(),
    /** Explicit lines (the editable preview). When omitted they come from the challans. */
    items: z.array(billItem).min(1).max(200).optional(),
  })
  .refine((b) => b.challanIds?.length || b.items?.length, "Pick challans or add item lines");

export const updateBillBody = billOptions.extend({ number: z.string().min(1).max(40).optional(), items: z.array(billItem).min(1).max(200).optional() });
export const listBillsQuery = pageQuery.extend({
  customerId: z.string().optional(),
  status: z.enum(["ACTIVE", "VOID"]).optional(),
  /** unpaid | partial | paid | overdue (ACTIVE bills) or void. Filters by the customer ledger, not just the bill row. */
  paymentStatus: z.enum(["unpaid", "partial", "paid", "overdue", "void"]).optional(),
  q: z.string().optional(),
  from: date.optional(),
  to: date.optional(),
});

/** Live totals for the edit-bill screen. Nothing is saved. */
export const previewBillBody = billOptions
  .extend({
    customerId: z.string().min(1),
    type: z.enum(["GST_INVOICE", "SIMPLE"]).default("GST_INVOICE"),
    /** Explicit lines, or the challans the bill would be made from. */
    items: z.array(billItem).min(1).max(200).optional(),
    challanIds: z.array(z.string()).max(200).optional(),
  })
  .refine((b) => b.challanIds?.length || b.items?.length, "Pick challans or add item lines");

/** A draft rendered as the real PDF (the on-screen preview). `number` is the bill being edited, if any. */
export const previewPdfBody = previewBillBody.and(z.object({ number: z.string().max(40).optional() }));

/** The settings preview: a sample bill drawn with the look and wording the form currently holds (saved or not). */
export const sampleBillBody = z.object({
  templateKey: z.enum(["classic", "modern", "compact"]),
  accentColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  showUpiQr: z.boolean().optional(),
  logoId: z.string().min(1).max(64).nullish(),
  signatureId: z.string().min(1).max(64).nullish(),
  upiId: z.string().max(100).nullish(),
  terms: z.string().max(2000).nullish(),
  footer: z.string().max(500).nullish(),
  declaration: z.string().max(500).nullish(),
});

// ── payments ────────────────────────────────────────────────────────────────
export const createPaymentBody = z.object({
  customerId: z.string().min(1),
  amount: paise.refine((v) => v > 0n, "Must be greater than zero"),
  mode: payMode,
  date,
  accountId: z.string().min(1),
  reference: z.string().max(60).nullish(),
  contractId: z.string().nullish(),
  note: z.string().max(500).nullish(),
  apply: z.discriminatedUnion("mode", [z.object({ mode: z.literal("oldest") }), z.object({ mode: z.literal("bill"), billId: z.string() })]).default({ mode: "oldest" }),
});
/** What would a payment clear? No writes. */
export const previewPaymentBody = z.object({
  customerId: z.string().min(1),
  amount: paise.refine((v) => v > 0n, "Must be greater than zero"),
  apply: z.discriminatedUnion("mode", [z.object({ mode: z.literal("oldest") }), z.object({ mode: z.literal("bill"), billId: z.string() })]).default({ mode: "oldest" }),
});
export const listPaymentsQuery = pageQuery.extend({ customerId: z.string().optional(), from: date.optional(), to: date.optional() });

// ── reports ─────────────────────────────────────────────────────────────────
export const summaryQuery = z.object({ from: date.optional(), to: date.optional() });
export const reportQuery = z.object({ from: date.optional(), to: date.optional() });
