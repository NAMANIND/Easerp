import { Prisma } from "@prisma/client";
import type { z } from "zod";
import { auditIn } from "./audit";
import type { TenantCtx } from "../../auth/context";
import { AppError, invalidState, notFound } from "../../http/errors";
import { pageArgs, paginate } from "../../http/pagination";
import { qtyMilli, roundDiv } from "../../../shared/gst";
import { createPaymentTx } from "./payments";
import type { createChallanBody, listChallansQuery, nextNumberQuery } from "./schemas";

const DUPLICATE = (bookNo: string, billNo: string) => new AppError("DUPLICATE_CHALLAN", `Challan ${bookNo}/${billNo} already exists`);

export async function createChallan(ctx: TenantCtx, input: z.infer<typeof createChallanBody>) {
  if (!(await ctx.db.customer.findFirst({ where: { id: input.customerId, active: true } }))) throw notFound("Customer");
  if (await ctx.db.challan.findFirst({ where: { bookNo: input.bookNo, billNo: input.billNo } })) throw DUPLICATE(input.bookNo, input.billNo);

  const items = input.items
    ? input.items.map((i) => ({ ...i, amount: i.amount ?? roundDiv(i.rate * qtyMilli(i.qty), 1000n) }))
    : [{ name: "Amount", qty: "1", unit: "pcs", rate: input.amountOnly!, amount: input.amountOnly! }];
  const total = items.reduce((s, i) => s + i.amount, 0n);

  try {
    return await ctx.db.$transaction(async (tx) => {
      const challan = await tx.challan.create({
        data: {
          customerId: input.customerId, bookNo: input.bookNo, billNo: input.billNo, date: input.date,
          status: input.paperOnly ? "PAPER_ONLY" : "OPEN", total, attachmentId: input.attachmentId ?? null, note: input.note ?? null, createdById: ctx.user.id,
        } as never,
      });
      await tx.challanItem.createMany({ data: items.map((i, position) => ({ challanId: challan.id, position, name: i.name, qty: i.qty, unit: i.unit, rate: i.rate, amount: i.amount })) as never });
      const payment = input.receivedNow
        ? await createPaymentTx(tx, ctx, { customerId: input.customerId, ...input.receivedNow, date: input.date, apply: { mode: "challan", challanId: challan.id } })
        : null;
      await auditIn(tx, ctx, { action: "challan.create", entityType: "challan", entityId: challan.id, after: { bookNo: input.bookNo, billNo: input.billNo, total } });
      return { ...challan, items, payment };
    });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") throw DUPLICATE(input.bookNo, input.billNo);
    throw e;
  }
}

/** Suggest the next challan number: same book, last number + 1 (or the latest book when none is given). */
export async function nextChallanNumber(ctx: TenantCtx, q: z.infer<typeof nextNumberQuery>) {
  const bookNo = q.bookNo ?? (await ctx.db.challan.findFirst({ orderBy: { createdAt: "desc" }, select: { bookNo: true } }))?.bookNo ?? "1";
  const inBook = await ctx.db.challan.findMany({ where: { bookNo }, select: { billNo: true } });
  const nums = inBook.map((c) => Number(c.billNo)).filter((n) => Number.isInteger(n));
  const last = nums.length ? Math.max(...nums) : null;
  return { bookNo, billNo: String((last ?? 0) + 1), lastBillNo: last === null ? null : String(last) };
}

export async function listChallans(ctx: TenantCtx, q: z.infer<typeof listChallansQuery>) {
  const where: Prisma.ChallanWhereInput = {
    ...(q.customerId ? { customerId: q.customerId } : {}),
    ...(q.status ? { status: q.status } : {}),
    ...(q.from || q.to ? { date: { ...(q.from ? { gte: q.from } : {}), ...(q.to ? { lte: q.to } : {}) } } : {}),
  };
  const rows = await ctx.db.challan.findMany({
    where, orderBy: [{ date: "desc" }, { id: "desc" }], include: { customer: { select: { id: true, name: true } } }, ...pageArgs(q),
  });
  return paginate(rows, q.limit);
}

export async function getChallan(ctx: TenantCtx, id: string) {
  const challan = await ctx.db.challan.findFirst({
    where: { id },
    include: { customer: { select: { id: true, name: true } }, items: { orderBy: { position: "asc" } }, bills: { include: { bill: { select: { id: true, number: true, status: true } } } } },
  });
  if (!challan) throw notFound("Challan");
  return challan;
}

export async function voidChallan(ctx: TenantCtx, id: string, reason: string) {
  return ctx.db.$transaction(async (tx) => {
    const c = await tx.challan.findFirst({ where: { id } });
    if (!c) throw notFound("Challan");
    if (c.status === "VOID") return c;
    if (c.status === "BILLED") throw invalidState("This challan is on a bill. Delete the bill first.");
    await tx.paymentAllocation.deleteMany({ where: { challanId: id } });
    const updated = await tx.challan.update({ where: { id }, data: { status: "VOID", voidedAt: new Date(), voidReason: reason } });
    await auditIn(tx, ctx, { action: "challan.void", entityType: "challan", entityId: id, reason });
    return updated;
  });
}
