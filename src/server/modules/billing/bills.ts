import { Prisma } from "@prisma/client";
import type { z } from "zod";
import type { TenantCtx } from "../../auth/context";
import { db as rawDb } from "../../db/client";
import { AppError, conflict, invalidState, notFound } from "../../http/errors";
import { pageArgs, paginate } from "../../http/pagination";
import { checkGstin, computeBill, taxModeFor, type ComputedBill, type LineInput } from "../../../shared/gst";
import { amountInWords } from "../../../shared/money-words";
import { shipToProblem } from "../../../shared/ship-to";
import type { Tx } from "../money/posting";
import { auditIn } from "./audit";
import { defaultCreditDays, loadBooks } from "./books";
import { buildStatement } from "./ledger";
import { nextSeriesNumber } from "./numbering";
import { matchesPaymentFilter } from "./bill-status";
import type { createBillBody, listBillsQuery, previewBillBody, updateBillBody } from "./schemas";

type Options = z.infer<typeof createBillBody> | z.infer<typeof updateBillBody>;
const DAY = 86_400_000;

/** A delivery address needs a name and a valid GSTIN/state when given. */
function assertShipTo(shipTo: { name: string; address?: string | null; gstin?: string | null; stateCode?: string | null } | null | undefined) {
  const problem = shipToProblem(shipTo);
  if (problem) throw new AppError("VALIDATION", problem, { shipTo: problem });
}
const utcToday = () => { const n = new Date(); return new Date(Date.UTC(n.getUTCFullYear(), n.getUTCMonth(), n.getUTCDate())); };

interface Extra { label: string; amount: bigint; gstRate?: number | null }
const extrasToJson = (e: Extra[]) => e.map((x) => ({ label: x.label, amount: x.amount.toString(), gstRate: x.gstRate ?? null }));
const extrasFromJson = (j: unknown): Extra[] => ((j as { label: string; amount: string; gstRate: number | null }[] | null) ?? []).map((x) => ({ label: x.label, amount: BigInt(x.amount), gstRate: x.gstRate }));

/** Supplier block frozen onto every bill. */
async function loadSupplier(tx: Tx, ctx: TenantCtx) {
  const [org, s] = await Promise.all([rawDb.organization.findUniqueOrThrow({ where: { id: ctx.orgId }, select: { name: true } }), tx.orgSettings.findFirstOrThrow({})]);
  const g = s.gstin ? checkGstin(s.gstin) : null;
  return {
    settings: s,
    snapshot: {
      name: s.legalName ?? org.name, gstin: s.gstin, pan: s.pan ?? (g?.valid ? g.pan : null), stateCode: s.stateCode ?? (g?.valid ? g.stateCode : null),
      address: s.address, phone: s.phone, email: s.email, bankDetails: s.bankDetails, upiId: s.upiId, signatureId: s.signatureId, logoId: s.logoId,
    },
  };
}

interface Priced {
  computed: ComputedBill;
  lines: (LineInput & { description: string; unit: string })[];
  placeOfSupply: string | null;
  supplierSnapshot: Awaited<ReturnType<typeof loadSupplier>>["snapshot"];
  buyerSnapshot: object;
}

/** Shared by create and update: validate GST rules, fill HSN/GST from the catalog, run the calculator. */
async function price(
  tx: Tx, ctx: TenantCtx,
  a: {
    type: "GST_INVOICE" | "SIMPLE";
    customer: { name: string; address: string | null; gstin: string | null; stateCode: string | null; pan: string | null; phone: string | null };
    lines: { description: string; hsn?: string | null; qty: string; unit: string; rate: bigint; discountPct?: number | null; gstRate?: number | null }[];
    placeOfSupply?: string | null; discountPct?: number | null; discountAmt?: bigint | null; extraCharges?: Extra[]; autoRoundOff: boolean;
  },
): Promise<Priced> {
  const { settings, snapshot } = await loadSupplier(tx, ctx);
  const isGst = a.type === "GST_INVOICE";

  if (isGst) {
    const sup = snapshot.gstin ? checkGstin(snapshot.gstin) : null;
    if (!sup?.valid) throw invalidState("Add a valid GSTIN in Settings before making GST tax invoices");
    if (a.customer.gstin) {
      const buyer = checkGstin(a.customer.gstin);
      if (!buyer.valid) throw new AppError("VALIDATION", "The customer's GSTIN is not valid. Fix or clear it first.", { gstin: buyer.reason });
    }
  }

  const catalog = isGst ? await tx.catalogItem.findMany({ where: { active: true } }) : [];
  const byName = new Map(catalog.map((c) => [c.name.toLowerCase(), c]));
  const lines = a.lines.map((l) => {
    const c = byName.get(l.description.toLowerCase());
    return {
      ...l,
      hsn: l.hsn ?? c?.hsn ?? null,
      gstRate: isGst ? (l.gstRate ?? (c?.gstRate != null ? Number(c.gstRate) : settings.defaultTaxRate != null ? Number(settings.defaultTaxRate) : 0)) : 0,
    };
  });

  const placeOfSupply = isGst ? (a.placeOfSupply ?? a.customer.stateCode ?? snapshot.stateCode ?? null) : null;
  const taxMode = isGst ? taxModeFor(snapshot.stateCode, placeOfSupply) : "NONE";
  const computed = computeBill({ taxMode, lines, discountAmt: a.discountAmt, discountPct: a.discountPct, extraCharges: a.extraCharges, autoRoundOff: a.autoRoundOff });
  return {
    computed, lines, placeOfSupply, supplierSnapshot: snapshot,
    buyerSnapshot: { name: a.customer.name, address: a.customer.address, gstin: a.customer.gstin, stateCode: a.customer.stateCode, pan: a.customer.pan, phone: a.customer.phone },
  };
}

/** Lines from challans: "merge" sums same item+unit+rate, otherwise challan-wise. */
function linesFromChallans(challans: { bookNo: string; billNo: string; items: { name: string; qty: Prisma.Decimal; unit: string; rate: bigint }[] }[], merge: boolean) {
  const out: { description: string; qty: string; unit: string; rate: bigint }[] = [];
  const merged = new Map<string, { description: string; qty: bigint; unit: string; rate: bigint }>();
  for (const c of challans) {
    for (const i of c.items) {
      const milli = BigInt(i.qty.mul(1000).toFixed(0));
      if (merge) {
        const k = `${i.name.toLowerCase()}|${i.unit}|${i.rate}`;
        const m = merged.get(k);
        if (m) m.qty += milli; else merged.set(k, { description: i.name, qty: milli, unit: i.unit, rate: i.rate });
      } else {
        out.push({ description: `${i.name} (Challan ${c.bookNo}/${c.billNo})`, qty: milliToQty(milli), unit: i.unit, rate: i.rate });
      }
    }
  }
  if (merge) for (const m of merged.values()) out.push({ description: m.description, qty: milliToQty(m.qty), unit: m.unit, rate: m.rate });
  return out;
}
const milliToQty = (m: bigint) => `${m / 1000n}.${(m % 1000n).toString().padStart(3, "0")}`;

const billData = (p: Priced) => ({
  subtotal: p.computed.subtotal, taxableValue: p.computed.taxableValue, cgst: p.computed.cgst, sgst: p.computed.sgst, igst: p.computed.igst,
  roundOff: p.computed.roundOff, total: p.computed.total, discountAmt: p.computed.discountAmt, taxMode: p.computed.taxMode,
  placeOfSupply: p.placeOfSupply, supplierSnapshot: p.supplierSnapshot, buyerSnapshot: p.buyerSnapshot,
});
const itemRows = (billId: string, p: Priced) =>
  p.lines.map((l, position) => {
    const c = p.computed.lines[position]!;
    return { billId, position, description: l.description, hsn: l.hsn ?? null, qty: l.qty, unit: l.unit, rate: l.rate, discountPct: l.discountPct ?? null, taxable: c.taxable, gstRate: c.gstRate, tax: c.tax, amount: c.amount };
  });

// ── create ──────────────────────────────────────────────────────────────────
export async function createBill(ctx: TenantCtx, input: z.infer<typeof createBillBody>) {
  assertShipTo(input.shipTo);
  try {
    return await ctx.db.$transaction(async (tx) => {
      const customer = await tx.customer.findFirst({ where: { id: input.customerId } });
      if (!customer) throw notFound("Customer");

      const challanIds = [...new Set(input.challanIds ?? [])];
      const challans = challanIds.length ? await tx.challan.findMany({ where: { id: { in: challanIds }, customerId: customer.id }, include: { items: { orderBy: { position: "asc" } } }, orderBy: { date: "asc" } }) : [];
      if (challans.length !== challanIds.length) throw notFound("Challan");
      const notOpen = challans.find((c) => c.status !== "OPEN");
      if (notOpen) throw invalidState(`Challan ${notOpen.bookNo}/${notOpen.billNo} is not open (${notOpen.status.toLowerCase()})`);

      const lines = input.items ?? linesFromChallans(challans, input.mergeItems ?? true);
      const date = input.date ?? utcToday();
      const settings = await tx.orgSettings.findFirstOrThrow({ select: { defaultCreditDays: true, defaultTemplate: true, accentColor: true } });
      const dueDate = input.dueDate ?? new Date(+date + (customer.creditDays ?? settings.defaultCreditDays) * DAY);

      const priced = await price(tx, ctx, {
        type: input.type, customer, lines, placeOfSupply: input.placeOfSupply, discountPct: input.discountPct, discountAmt: input.discountAmt,
        extraCharges: input.extraCharges, autoRoundOff: input.roundOff ?? true,
      });

      const number = await nextSeriesNumber(tx, ctx.orgId, "BILL", date);
      const bill = await tx.bill.create({
        data: {
          customerId: customer.id, type: input.type, number, date, dueDate, ...billData(priced),
          reverseCharge: input.reverseCharge ?? false, poNo: input.poNo ?? null, vehicleNo: input.vehicleNo ?? null, ewayBillNo: input.ewayBillNo ?? null,
          shipToSnapshot: input.shipTo ?? undefined, templateKey: input.templateKey ?? settings.defaultTemplate, accentColor: input.accentColor ?? settings.accentColor,
          mergeItems: input.mergeItems ?? true, discountPct: input.discountPct ?? null,
          extraCharges: input.extraCharges?.length ? extrasToJson(input.extraCharges) : undefined,
          notes: input.notes ?? null, terms: input.terms ?? null, createdById: ctx.user.id,
        } as never,
      });
      await tx.billItem.createMany({ data: itemRows(bill.id, priced) as never });

      if (challans.length) {
        await tx.billChallan.createMany({ data: challans.map((c) => ({ billId: bill.id, challanId: c.id })) as never });
        await tx.challan.updateMany({ where: { id: { in: challanIds } }, data: { status: "BILLED" } });
        // money already applied to those challans now belongs to the bill that replaces them
        await tx.paymentAllocation.updateMany({ where: { challanId: { in: challanIds } }, data: { billId: bill.id, challanId: null } });
      }
      if (input.includePreviousBalance) {
        const [books, days] = await Promise.all([loadBooks(tx, [customer.id]), defaultCreditDays(tx)]);
        const s = buildStatement(books[0]!, days, new Date());
        await tx.bill.update({ where: { id: bill.id }, data: { previousBalance: s.balance - bill.total } });
      }
      await auditIn(tx, ctx, { action: "bill.create", entityType: "bill", entityId: bill.id, after: { number, customerId: customer.id, total: bill.total, challans: challanIds } });
      return presentBill(tx, bill.id);
    });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") throw conflict("That bill number already exists");
    throw e;
  }
}

// ── read ────────────────────────────────────────────────────────────────────
async function presentBill(db: TenantCtx["db"] | Tx, id: string) {
  const bill = await db.bill.findFirst({
    where: { id },
    include: {
      customer: { select: { id: true, name: true } },
      items: { orderBy: { position: "asc" } },
      challans: { include: { challan: { select: { id: true, bookNo: true, billNo: true, date: true, total: true } } } },
    },
  });
  if (!bill) throw notFound("Bill");

  // payment status from the customer's ledger
  const [books, days] = await Promise.all([loadBooks(db, [bill.customerId]), defaultCreditDays(db)]);
  const doc = buildStatement(books[0]!, days, new Date()).docs.find((d) => d.id === bill.id);

  const recomputed = computeBill({
    taxMode: bill.taxMode, discountAmt: bill.discountAmt, extraCharges: extrasFromJson(bill.extraCharges),
    lines: bill.items.map((i) => ({ qty: i.qty.toString(), rate: i.rate, hsn: i.hsn, discountPct: i.discountPct != null ? Number(i.discountPct) : null, gstRate: i.gstRate != null ? Number(i.gstRate) : null })),
  });
  return {
    ...bill,
    challans: bill.challans.map((c) => c.challan),
    payment: bill.status === "ACTIVE" && doc ? { paid: doc.paid, outstanding: doc.outstanding, status: doc.status, daysOverdue: doc.daysOverdue } : null,
    hsnSummary: recomputed.hsnSummary,
    amountInWords: amountInWords(bill.total),
  };
}

export const getBill = (ctx: TenantCtx, id: string) => presentBill(ctx.db, id);

/** Payment status of each bill, from the customers' ledgers. */
async function paymentDocs(db: TenantCtx["db"] | Tx, customerIds: string[]) {
  const [books, days] = await Promise.all([loadBooks(db, customerIds), defaultCreditDays(db)]);
  const out = new Map<string, { paid: bigint; outstanding: bigint; status: "paid" | "partial" | "unpaid"; daysOverdue: number }>();
  for (const book of books) for (const d of buildStatement(book, days, new Date()).docs) if (d.kind === "bill" && d.id) out.set(d.id, { paid: d.paid, outstanding: d.outstanding, status: d.status, daysOverdue: d.daysOverdue });
  return out;
}

export async function listBills(ctx: TenantCtx, q: z.infer<typeof listBillsQuery>) {
  const status = q.paymentStatus === "void" ? "VOID" : q.paymentStatus ? "ACTIVE" : q.status;
  const where: Prisma.BillWhereInput = {
    ...(q.customerId ? { customerId: q.customerId } : {}),
    ...(status ? { status } : {}),
    ...(q.q ? { OR: [{ number: { contains: q.q, mode: "insensitive" } }, { customer: { name: { contains: q.q, mode: "insensitive" } } }] } : {}),
    ...(q.from || q.to ? { date: { ...(q.from ? { gte: q.from } : {}), ...(q.to ? { lte: q.to } : {}) } } : {}),
  };
  const select = { id: true, customerId: true, number: true, type: true, date: true, createdAt: true, dueDate: true, total: true, status: true, customer: { select: { id: true, name: true } } } as const;
  const orderBy = [{ date: "desc" as const }, { id: "desc" as const }];

  const filter = q.paymentStatus && q.paymentStatus !== "void" ? q.paymentStatus : null;
  if (filter) {
    // the payment state lives in the ledger, so filter first and page the result
    const all = await ctx.db.bill.findMany({ where, orderBy, select, take: 1000 });
    const docs = await paymentDocs(ctx.db, [...new Set(all.map((b) => b.customerId))]);
    const rows = all.filter((b) => matchesPaymentFilter(docs.get(b.id), filter)).map((b) => ({ ...b, payment: docs.get(b.id)! }));
    const start = q.cursor ? rows.findIndex((r) => r.id === q.cursor) + 1 : 0;
    return paginate(rows.slice(start, start + q.limit + 1), q.limit);
  }
  const rows = await ctx.db.bill.findMany({ where, orderBy, select, ...pageArgs(q) });
  const docs = await paymentDocs(ctx.db, [...new Set(rows.map((b) => b.customerId))]);
  return paginate(rows.map((b) => ({ ...b, payment: b.status === "ACTIVE" ? (docs.get(b.id) ?? null) : null })), q.limit);
}

/** Live totals for the edit screen: same maths as save, nothing is written. */
export async function previewBill(ctx: TenantCtx, input: z.infer<typeof previewBillBody>) {
  return ctx.db.$transaction(async (tx) => {
    const customer = await tx.customer.findFirst({ where: { id: input.customerId } });
    if (!customer) throw notFound("Customer");
    let lines = input.items;
    if (!lines) {
      const ids = [...new Set(input.challanIds ?? [])];
      const challans = await tx.challan.findMany({ where: { id: { in: ids }, customerId: customer.id }, include: { items: { orderBy: { position: "asc" } } }, orderBy: { date: "asc" } });
      if (challans.length !== ids.length) throw notFound("Challan");
      lines = linesFromChallans(challans, input.mergeItems ?? true);
    }
    const priced = await price(tx, ctx, {
      type: input.type, customer, lines, placeOfSupply: input.placeOfSupply, discountPct: input.discountPct, discountAmt: input.discountAmt,
      extraCharges: input.extraCharges, autoRoundOff: input.roundOff ?? true,
    });
    const c = priced.computed;
    return {
      customer: { name: customer.name, gstin: customer.gstin }, supplier: { name: priced.supplierSnapshot.name, gstin: priced.supplierSnapshot.gstin ?? null },
      taxMode: c.taxMode, placeOfSupply: priced.placeOfSupply, supplierStateCode: priced.supplierSnapshot.stateCode,
      rule: c.taxMode === "NONE" ? "No GST on this bill" : c.taxMode === "CGST_SGST" ? "Same state: CGST + SGST" : "Inter-state sale: IGST",
      lines: priced.lines.map((l, i) => ({ description: l.description, qty: l.qty, unit: l.unit, rate: l.rate, hsn: l.hsn ?? null, gstRate: priced.computed.lines[i]!.gstRate, taxable: c.lines[i]!.taxable, tax: c.lines[i]!.tax, amount: c.lines[i]!.amount })),
      subtotal: c.subtotal, discountAmt: c.discountAmt, taxableValue: c.taxableValue, cgst: c.cgst, sgst: c.sgst, igst: c.igst, roundOff: c.roundOff, total: c.total,
      hsnSummary: c.hsnSummary, amountInWords: amountInWords(c.total),
    };
  });
}

/** A priced bill shaped like a saved one, so the PDF renderer can draw it before (or without) saving. */
function draftRecord(p: Priced, o: {
  number: string; type: "GST_INVOICE" | "SIMPLE"; date: Date; dueDate: Date; templateKey: string; accentColor: string; reverseCharge: boolean;
  poNo: string | null; vehicleNo: string | null; ewayBillNo: string | null; shipTo: object | null; extraCharges?: Extra[]; notes: string | null; terms: string | null;
}) {
  const c = p.computed;
  return {
    number: o.number, type: o.type, date: o.date, createdAt: null, dueDate: o.dueDate, status: "ACTIVE", payment: null,
    taxMode: c.taxMode, templateKey: o.templateKey, accentColor: o.accentColor,
    placeOfSupply: p.placeOfSupply, reverseCharge: o.reverseCharge, poNo: o.poNo, vehicleNo: o.vehicleNo, ewayBillNo: o.ewayBillNo,
    supplierSnapshot: p.supplierSnapshot, buyerSnapshot: p.buyerSnapshot, shipToSnapshot: o.shipTo,
    items: itemRows("draft", p).map((r) => ({ description: r.description, hsn: r.hsn, qty: r.qty, unit: r.unit, rate: r.rate, discountPct: r.discountPct, taxable: r.taxable, gstRate: r.gstRate, tax: r.tax, amount: r.amount })),
    hsnSummary: c.hsnSummary, subtotal: c.subtotal, discountAmt: c.discountAmt, cgst: c.cgst, sgst: c.sgst, igst: c.igst, roundOff: c.roundOff, total: c.total,
    extraCharges: o.extraCharges?.length ? extrasToJson(o.extraCharges) : null, amountInWords: amountInWords(c.total), notes: o.notes, terms: o.terms,
  };
}

/**
 * A made-up bill in the business's own details (name, address, GSTIN, logo, signature, UPI), for the settings preview.
 * It is a GST invoice when the company GSTIN is valid, otherwise a simple bill. Nothing is saved.
 */
export async function sampleBill(ctx: TenantCtx, o: { templateKey: string; accentColor: string; terms?: string | null }) {
  return ctx.db.$transaction(async (tx) => {
    const { snapshot } = await loadSupplier(tx, ctx);
    const type = snapshot.gstin && checkGstin(snapshot.gstin).valid ? "GST_INVOICE" as const : "SIMPLE" as const;
    const customer = { name: "Sample Customer", address: "12 Main Road, Your City", gstin: null, stateCode: snapshot.stateCode, pan: null, phone: "98765 43210" };
    const lines = [
      { description: "Cement 50 kg bag", hsn: "2523", qty: "100", unit: "bag", rate: 42000n, gstRate: 18 },
      { description: "River sand", hsn: "2505", qty: "12", unit: "ton", rate: 150000n, gstRate: 5 },
      { description: "Steel bar 12 mm", hsn: "7214", qty: "2.5", unit: "ton", rate: 6200000n, gstRate: 18 },
    ];
    const p = await price(tx, ctx, { type, customer, lines, autoRoundOff: true });
    const date = utcToday();
    return draftRecord(p, {
      number: "SAMPLE-0001", type, date, dueDate: new Date(+date + 15 * DAY), templateKey: o.templateKey, accentColor: o.accentColor,
      reverseCharge: false, poNo: null, vehicleNo: null, ewayBillNo: null, shipTo: null, notes: null, terms: o.terms ?? null,
    });
  });
}

/**
 * A not-yet-saved bill shaped like a saved one, so the PDF renderer can draw it. Same pricing as create/update; nothing is
 * written. The number is the one being edited, or "Draft" for a new bill (the real number is only taken on save).
 */
export async function draftBill(ctx: TenantCtx, input: z.infer<typeof previewBillBody> & { number?: string }) {
  return ctx.db.$transaction(async (tx) => {
    const customer = await tx.customer.findFirst({ where: { id: input.customerId } });
    if (!customer) throw notFound("Customer");
    let lines = input.items;
    if (!lines) {
      const ids = [...new Set(input.challanIds ?? [])];
      const challans = await tx.challan.findMany({ where: { id: { in: ids }, customerId: customer.id }, include: { items: { orderBy: { position: "asc" } } }, orderBy: { date: "asc" } });
      if (challans.length !== ids.length) throw notFound("Challan");
      lines = linesFromChallans(challans, input.mergeItems ?? true);
    }
    const settings = await tx.orgSettings.findFirstOrThrow({ select: { defaultCreditDays: true, defaultTemplate: true, accentColor: true } });
    const date = input.date ?? utcToday();
    const dueDate = input.dueDate ?? new Date(+date + (customer.creditDays ?? settings.defaultCreditDays) * DAY);
    const p = await price(tx, ctx, {
      type: input.type, customer, lines, placeOfSupply: input.placeOfSupply, discountPct: input.discountPct, discountAmt: input.discountAmt,
      extraCharges: input.extraCharges, autoRoundOff: input.roundOff ?? true,
    });
    return draftRecord(p, {
      number: input.number ?? "Draft", type: input.type, date, dueDate, templateKey: input.templateKey ?? settings.defaultTemplate, accentColor: input.accentColor ?? settings.accentColor,
      reverseCharge: input.reverseCharge ?? false, poNo: input.poNo ?? null, vehicleNo: input.vehicleNo ?? null, ewayBillNo: input.ewayBillNo ?? null,
      shipTo: input.shipTo ?? null, extraCharges: input.extraCharges, notes: input.notes ?? null, terms: input.terms ?? null,
    });
  });
}

// ── update ──────────────────────────────────────────────────────────────────
const PRICING_KEYS = ["items", "discountPct", "discountAmt", "extraCharges", "roundOff", "placeOfSupply"] as const;

export async function updateBill(ctx: TenantCtx, id: string, input: z.infer<typeof updateBillBody>) {
  assertShipTo(input.shipTo);
  try {
    return await ctx.db.$transaction(async (tx) => {
      const bill = await tx.bill.findFirst({ where: { id }, include: { items: { orderBy: { position: "asc" } }, customer: true } });
      if (!bill) throw notFound("Bill");
      if (bill.status !== "ACTIVE") throw invalidState("A deleted bill cannot be edited");
      if (input.number && input.number !== bill.number && (await tx.bill.findFirst({ where: { number: input.number } }))) throw conflict("That bill number already exists");

      const { items, number, roundOff, ...rest } = input;
      const header: Record<string, unknown> = {
        ...(number ? { number } : {}),
        ...(rest.date ? { date: rest.date } : {}), ...(rest.dueDate ? { dueDate: rest.dueDate } : {}),
        ...(rest.reverseCharge !== undefined ? { reverseCharge: rest.reverseCharge } : {}),
        ...(rest.poNo !== undefined ? { poNo: rest.poNo } : {}), ...(rest.vehicleNo !== undefined ? { vehicleNo: rest.vehicleNo } : {}), ...(rest.ewayBillNo !== undefined ? { ewayBillNo: rest.ewayBillNo } : {}),
        ...(rest.shipTo !== undefined ? { shipToSnapshot: rest.shipTo ?? Prisma.DbNull } : {}),
        ...(rest.templateKey ? { templateKey: rest.templateKey } : {}), ...(rest.accentColor ? { accentColor: rest.accentColor } : {}),
        ...(rest.mergeItems !== undefined ? { mergeItems: rest.mergeItems } : {}),
        ...(rest.notes !== undefined ? { notes: rest.notes } : {}), ...(rest.terms !== undefined ? { terms: rest.terms } : {}),
      };

      const before = { total: bill.total, number: bill.number };
      if (PRICING_KEYS.some((k) => (input as Record<string, unknown>)[k] !== undefined)) {
        const lines = items ?? bill.items.map((i) => ({ description: i.description, hsn: i.hsn, qty: i.qty.toString(), unit: i.unit, rate: i.rate, discountPct: i.discountPct != null ? Number(i.discountPct) : null, gstRate: i.gstRate != null ? Number(i.gstRate) : null }));
        const extra = input.extraCharges ?? extrasFromJson(bill.extraCharges);
        const discountPct = input.discountPct !== undefined ? input.discountPct : bill.discountPct != null ? Number(bill.discountPct) : null;
        // a fixed discount stays fixed unless the caller changes either discount field
        const keepFixed = input.discountPct === undefined && input.discountAmt === undefined && discountPct == null;
        const priced = await price(tx, ctx, {
          type: bill.type, customer: bill.customer, lines, placeOfSupply: input.placeOfSupply ?? bill.placeOfSupply,
          discountPct, discountAmt: input.discountAmt !== undefined ? input.discountAmt : keepFixed ? bill.discountAmt : null,
          extraCharges: extra, autoRoundOff: roundOff ?? (bill.roundOff !== 0n || bill.total % 100n === 0n),
        });
        Object.assign(header, billData(priced), { discountPct, extraCharges: extra.length ? extrasToJson(extra) : Prisma.DbNull });
        await tx.billItem.deleteMany({ where: { billId: id } });
        await tx.billItem.createMany({ data: itemRows(id, priced) as never });
      }
      if (Object.keys(header).length) await tx.bill.update({ where: { id }, data: header as never });
      const after = await tx.bill.findFirstOrThrow({ where: { id }, select: { total: true, number: true } });
      await auditIn(tx, ctx, { action: "bill.update", entityType: "bill", entityId: id, before, after });
      return presentBill(tx, id);
    });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") throw conflict("That bill number already exists");
    throw e;
  }
}

// ── void ────────────────────────────────────────────────────────────────────
export async function voidBill(ctx: TenantCtx, id: string, reason: string) {
  return ctx.db.$transaction(async (tx) => {
    const bill = await tx.bill.findFirst({ where: { id }, include: { challans: true } });
    if (!bill) throw notFound("Bill");
    if (bill.status === "VOID") return presentBill(tx, id);
    await tx.bill.update({ where: { id }, data: { status: "VOID", voidedAt: new Date(), voidReason: reason } });
    // challans go back to Open so they can be billed again
    await tx.challan.updateMany({ where: { id: { in: bill.challans.map((c) => c.challanId) }, status: "BILLED" }, data: { status: "OPEN" } });
    // money applied to this bill is no longer allocated: it shows as customer credit
    await tx.paymentAllocation.deleteMany({ where: { billId: id } });
    await auditIn(tx, ctx, { action: "bill.void", entityType: "bill", entityId: id, reason, before: { total: bill.total, number: bill.number } });
    return presentBill(tx, id);
  });
}

/** PDF rendering is out of scope for now. */
