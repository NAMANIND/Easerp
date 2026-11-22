import type { TenantCtx } from "@/server/auth/context";
import { createCustomer } from "@/server/modules/billing/customers";
import { createChallan } from "@/server/modules/billing/challans";
import { createBill } from "@/server/modules/billing/bills";
import { createPayment } from "@/server/modules/billing/payments";
import { createBillBody, createChallanBody, createPaymentBody, createCustomerBody } from "@/server/modules/billing/schemas";
import { createSite } from "@/server/modules/core/service";
import { createSiteBody } from "@/server/modules/core/schemas";
import { createPayable } from "@/server/modules/money/payables.service";
import { createTxn } from "@/server/modules/money/txns.service";
import { createPayableBody, createTxnBody } from "@/server/modules/money/schemas";
import { createWorker } from "@/server/modules/payroll/workers.service";
import { createWorkerBody } from "@/server/modules/payroll/schemas";
import { cashAccountId, parse, uid } from "./kit";

type Rec = { id: string };

/** Money in: becomes a fund. Returns the txn (its id is the fund's txn id). */
export async function addFund(ctx: TenantCtx, paise: number | string, extra: Record<string, unknown> = {}) {
  return (await createTxn(ctx, parse(createTxnBody, { direction: "IN", amount: String(paise), date: "2026-11-10", accountId: await cashAccountId(ctx), fundType: "PROJECT_ADVANCE", counterpartyName: "Client", ...extra }))) as Rec & { fund: Rec };
}

/** Money out with the given `funds` choice. */
export async function addExpense(ctx: TenantCtx, paise: number | string, funds: unknown = "auto", extra: Record<string, unknown> = {}) {
  return (await createTxn(ctx, parse(createTxnBody, { direction: "OUT", amount: String(paise), date: "2026-11-12", accountId: await cashAccountId(ctx), funds, counterpartyName: "Shop", ...extra }))) as Rec & { paidFrom: { fundTxnId: string; amount: bigint }[] };
}

export async function addSite(ctx: TenantCtx, name = `Site ${uid()}`) {
  return (await createSite(ctx, parse(createSiteBody, { name }))) as Rec;
}

export async function addWorker(ctx: TenantCtx, siteId: string, ratePerDay = "80000", name = `Worker ${uid()}`) {
  return (await createWorker(ctx, parse(createWorkerBody, { name, sites: [{ siteId, cycle: "DAILY", ratePerDay }] }))) as Rec;
}

export async function addCustomer(ctx: TenantCtx, name = `Customer ${uid()}`) {
  return (await createCustomer(ctx, parse(createCustomerBody, { name }))) as Rec;
}

let book = 100;
export async function addChallan(ctx: TenantCtx, customerId: string, paise: number | string = "100000", date = "2026-11-10") {
  return (await createChallan(ctx, parse(createChallanBody, { customerId, bookNo: String(book++), billNo: String(book), date, amountOnly: String(paise) }))) as Rec;
}

export async function addBill(ctx: TenantCtx, customerId: string, body: Record<string, unknown>) {
  return (await createBill(ctx, parse(createBillBody, { customerId, ...body }))) as Rec & { number: string; total: bigint };
}

export async function addPayment(ctx: TenantCtx, customerId: string, paise: number | string, extra: Record<string, unknown> = {}) {
  return (await createPayment(ctx, parse(createPaymentBody, { customerId, amount: String(paise), mode: "CASH", date: "2026-11-15", accountId: await cashAccountId(ctx), ...extra }))) as Rec;
}

export async function addPayable(ctx: TenantCtx, paise: number | string) {
  return (await createPayable(ctx, parse(createPayableBody, { partyName: "Supplier", amount: String(paise), billDate: "2026-11-01" }))) as Rec;
}

/** One of everything in an org, for isolation tests. */
export async function populate(ctx: TenantCtx) {
  const site = await addSite(ctx);
  const worker = await addWorker(ctx, site.id);
  const customer = await addCustomer(ctx);
  const challan = await addChallan(ctx, customer.id, "250000");
  const bill = await addBill(ctx, customer.id, { type: "SIMPLE", items: [{ description: "Item", qty: "1", rate: "100000" }] });
  const payment = await addPayment(ctx, customer.id, "50000");
  const fundTxn = await addFund(ctx, "1000000");
  const expense = await addExpense(ctx, "100000", "none");
  const payable = await addPayable(ctx, "300000");
  const attachment = await ctx.db.attachment.create({ data: { storageKey: `${ctx.orgId}/${uid()}`, filename: "a.png", mime: "image/png", sizeBytes: 10, uploadedById: ctx.user.id } as never });
  return { site, worker, customer, challan, bill, payment, fundTxn, fundId: fundTxn.fund.id, expense, payable, attachment };
}
