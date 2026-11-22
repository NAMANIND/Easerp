import type { Prisma } from "@prisma/client";
import type { z } from "zod";
import { auditIn } from "./audit";
import type { TenantCtx } from "../../auth/context";
import { AppError, notFound } from "../../http/errors";
import { pageArgs, paginate } from "../../http/pagination";
import { postMoneyIn, voidTxn, type Tx } from "../money/posting";
import { allocatePayment, type ApplyMode, type DocRef, type OpenDoc } from "./allocation";
import { defaultCreditDays, loadBooks } from "./books";
import { buildStatement } from "./ledger";
import type { createPaymentBody, listPaymentsQuery, previewPaymentBody } from "./schemas";

export interface PaymentInput {
  customerId: string;
  amount: bigint;
  mode: "CASH" | "UPI" | "BANK" | "CHEQUE";
  date: Date;
  accountId: string;
  reference?: string | null;
  contractId?: string | null;
  note?: string | null;
  apply: ApplyMode;
}

/**
 * Record a customer payment inside the caller's transaction:
 * MoneyTxn(IN) + Fund + Payment + allocations. Shared by POST /payments and "received now" on a challan.
 */
export async function createPaymentTx(tx: Tx, ctx: TenantCtx, input: PaymentInput) {
  const customer = await tx.customer.findFirst({ where: { id: input.customerId } });
  if (!customer) throw notFound("Customer");
  if (!(await tx.moneyAccount.findFirst({ where: { id: input.accountId, active: true } }))) throw notFound("Account");

  const [books, days] = await Promise.all([loadBooks(tx, [customer.id]), defaultCreditDays(tx)]);
  const statement = buildStatement(books[0]!, days, new Date());
  const docs: OpenDoc[] = statement.docs.map((d, i) => ({
    ref: (d.kind === "opening" ? { kind: "opening" } : { kind: d.kind, id: d.id! }) as DocRef,
    key: d.key, date: d.date, seq: i, outstanding: d.outstanding,
  }));
  if (input.apply.mode === "bill" && !docs.some((d) => d.key === `bill:${input.apply.mode === "bill" ? input.apply.billId : ""}`)) {
    throw new AppError("INVALID_STATE", "That bill is not open for this customer");
  }
  const { parts, credit } = allocatePayment(input.amount, docs, input.apply);

  const { txn } = await postMoneyIn(tx, ctx, {
    amount: input.amount, date: input.date, accountId: input.accountId, fundType: "CUSTOMER_PAYMENT",
    contractId: input.contractId, counterpartyName: customer.name, counterpartyType: "customer", counterpartyId: customer.id,
    reference: input.reference, note: input.note, source: "BILLING",
  });
  const payment = await tx.payment.create({
    data: { customerId: customer.id, amount: input.amount, mode: input.mode, date: input.date, reference: input.reference ?? null, accountId: input.accountId, contractId: input.contractId ?? null, txnId: txn.id, note: input.note ?? null, createdById: ctx.user.id } as never,
  });
  await tx.moneyTxn.update({ where: { id: txn.id }, data: { sourceId: payment.id } });
  if (parts.length) {
    await tx.paymentAllocation.createMany({
      data: parts.map((p) => ({
        paymentId: payment.id, amount: p.amount,
        billId: p.ref.kind === "bill" ? p.ref.id : null,
        challanId: p.ref.kind === "challan" ? p.ref.id : null,
      })) as never,
    });
  }
  await auditIn(tx, ctx, { action: "payment.create", entityType: "payment", entityId: payment.id, after: { customerId: customer.id, amount: input.amount, apply: input.apply, credit } });

  return {
    ...payment,
    fundTxnId: txn.id,
    allocations: parts.map((p) => ({ document: p.ref, amount: p.amount })),
    advanceCredit: credit,
  };
}

/** What a payment would clear, without recording anything. */
export async function previewPayment(ctx: TenantCtx, input: z.infer<typeof previewPaymentBody>) {
  const customer = await ctx.db.customer.findFirst({ where: { id: input.customerId }, select: { id: true } });
  if (!customer) throw notFound("Customer");
  const [books, days] = await Promise.all([loadBooks(ctx.db, [customer.id]), defaultCreditDays(ctx.db)]);
  const statement = buildStatement(books[0]!, days, new Date());
  const docs: OpenDoc[] = statement.docs.map((d, i) => ({
    ref: (d.kind === "opening" ? { kind: "opening" } : { kind: d.kind, id: d.id! }) as DocRef, key: d.key, date: d.date, seq: i, outstanding: d.outstanding,
  }));
  if (input.apply.mode === "bill" && !docs.some((d) => d.key === `bill:${input.apply.mode === "bill" ? input.apply.billId : ""}`)) {
    throw new AppError("INVALID_STATE", "That bill is not open for this customer");
  }
  const { parts, credit } = allocatePayment(input.amount, docs, input.apply);
  const byKey = new Map(statement.docs.map((d) => [d.key, d]));
  return {
    clears: parts.map((p) => {
      const d = byKey.get(p.ref.kind === "opening" ? "opening" : `${p.ref.kind}:${p.ref.id}`);
      return { label: d?.label ?? "Document", amount: p.amount, outstandingBefore: d?.outstanding ?? 0n, outstandingAfter: (d?.outstanding ?? 0n) - p.amount, clearsFully: (d?.outstanding ?? 0n) === p.amount };
    }),
    advanceCredit: credit,
  };
}

export const createPayment = (ctx: TenantCtx, input: z.infer<typeof createPaymentBody>) =>
  ctx.db.$transaction((tx) => createPaymentTx(tx, ctx, input));

export async function listPayments(ctx: TenantCtx, q: z.infer<typeof listPaymentsQuery>) {
  const where: Prisma.PaymentWhereInput = {
    ...(q.customerId ? { customerId: q.customerId } : {}),
    ...(q.from || q.to ? { date: { ...(q.from ? { gte: q.from } : {}), ...(q.to ? { lte: q.to } : {}) } } : {}),
  };
  const rows = await ctx.db.payment.findMany({
    where, orderBy: [{ date: "desc" }, { id: "desc" }],
    include: { customer: { select: { id: true, name: true } }, allocations: true },
    ...pageArgs(q),
  });
  // the fund each payment created, so the app can link to it
  const funds = await ctx.db.fund.findMany({ where: { txnId: { in: rows.map((r) => r.txnId) } }, select: { id: true, txnId: true } });
  const fundByTxn = new Map(funds.map((f) => [f.txnId, f.id]));
  return paginate(rows.map((r) => ({ ...r, fundId: fundByTxn.get(r.txnId) ?? null })), q.limit);
}

export async function voidPayment(ctx: TenantCtx, id: string, reason: string) {
  return ctx.db.$transaction(async (tx) => {
    const payment = await tx.payment.findFirst({ where: { id } });
    if (!payment) throw notFound("Payment");
    if (payment.voidedAt) return payment;
    await voidTxn(tx, ctx, payment.txnId, reason);
    const updated = await tx.payment.update({ where: { id }, data: { voidedAt: new Date(), voidReason: reason } });
    await auditIn(tx, ctx, { action: "payment.void", entityType: "payment", entityId: id, reason });
    return updated;
  });
}
