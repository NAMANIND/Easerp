import { beforeAll, describe, expect, it } from "vitest";
import type { TenantCtx } from "@/server/auth/context";
import { db } from "@/server/db/client";
import { getBill, listBills, updateBill, voidBill } from "@/server/modules/billing/bills";
import { getChallan, listChallans, voidChallan } from "@/server/modules/billing/challans";
import { getCustomer, listCustomers, updateCustomer } from "@/server/modules/billing/customers";
import { listPayments, voidPayment } from "@/server/modules/billing/payments";
import { listBillsQuery, listChallansQuery, listCustomersQuery, listPaymentsQuery, updateBillBody, updateCustomerBody } from "@/server/modules/billing/schemas";
import { getFundStatement, listFunds, updateFund } from "@/server/modules/money/funds.service";
import { createLink } from "@/server/modules/money/links.service";
import { createPayableBody, createTxnBody, listFundsQuery, listTxnsQuery, updateFundBody, updateTxnBody } from "@/server/modules/money/schemas";
import { getPayable, voidPayable } from "@/server/modules/money/payables.service";
import { createTxn, getTxn, listTxns, updateTxn, voidTxnById } from "@/server/modules/money/txns.service";
import { getWorker, listWorkers, updateWorker } from "@/server/modules/payroll/workers.service";
import { listWorkersQuery, updateWorkerBody } from "@/server/modules/payroll/schemas";
import { readAttachment } from "@/server/modules/attachments/service";
import { cashAccountId, errorOf, newAdmin, newOrg, parse, type TestOrg } from "./kit";
import { addCustomer, addExpense, addFund, addWorker, populate } from "./world";

let A: TestOrg, B: TestOrg, a: Awaited<ReturnType<typeof populate>>, b: Awaited<ReturnType<typeof populate>>;
const ids = (rows: { id: string }[]) => rows.map((r) => r.id);
const NOT_FOUND = { code: "NOT_FOUND" };

beforeAll(async () => {
  const admin = await newAdmin();
  A = await newOrg(admin);
  B = await newOrg(admin);
  a = await populate(A.owner);
  b = await populate(B.owner);
});

describe("tenant isolation: org B can never see or change org A", () => {
  it("lists only contain the caller's own rows", async () => {
    const B_ = B.owner;
    expect(ids((await listWorkers(B_, parse(listWorkersQuery, {})) as { items: { id: string }[] }).items)).toEqual([b.worker.id]);
    expect(ids((await listCustomers(B_, parse(listCustomersQuery, {}))).items)).toEqual([b.customer.id]);
    expect(ids((await listBills(B_, parse(listBillsQuery, {}))).items)).toEqual([b.bill.id]);
    expect(ids((await listChallans(B_, parse(listChallansQuery, {}))).items)).toEqual([b.challan.id]);
    expect(ids((await listPayments(B_, parse(listPaymentsQuery, {}))).items)).toEqual([b.payment.id]);
    const txnIds = ids((await listTxns(B_, parse(listTxnsQuery, {}))).items);
    expect(txnIds).toContain(b.fundTxn.id);
    expect(txnIds).not.toContain(a.fundTxn.id);
    expect(txnIds).not.toContain(a.expense.id);
    const fundIds = ids((await listFunds(B_, parse(listFundsQuery, { status: "all" }))).items);
    expect(fundIds).toContain(b.fundId);
    expect(fundIds).not.toContain(a.fundId);
  });

  it("reading org A's records by id is NOT_FOUND", async () => {
    const B_ = B.owner;
    expect(await errorOf(() => getWorker(B_, a.worker.id))).toMatchObject(NOT_FOUND);
    expect(await errorOf(() => getCustomer(B_, a.customer.id))).toMatchObject(NOT_FOUND);
    expect(await errorOf(() => getBill(B_, a.bill.id))).toMatchObject(NOT_FOUND);
    expect(await errorOf(() => getChallan(B_, a.challan.id))).toMatchObject(NOT_FOUND);
    expect(await errorOf(() => getTxn(B_, a.fundTxn.id))).toMatchObject(NOT_FOUND);
    expect(await errorOf(() => getFundStatement(B_, a.fundId))).toMatchObject(NOT_FOUND);
    expect(await errorOf(() => getPayable(B_, a.payable.id))).toMatchObject(NOT_FOUND);
    expect(await errorOf(() => readAttachment(B_, a.attachment.id))).toMatchObject(NOT_FOUND);
    expect(await B_.db.attachment.findFirst({ where: { id: a.attachment.id } })).toBeNull();
    expect(await B_.db.attachment.findMany()).toHaveLength(1); // only B's own
  });

  it("updating org A's records is NOT_FOUND and changes nothing", async () => {
    const B_ = B.owner;
    expect(await errorOf(() => updateWorker(B_, a.worker.id, parse(updateWorkerBody, { name: "Hacked" })))).toMatchObject(NOT_FOUND);
    expect(await errorOf(() => updateCustomer(B_, a.customer.id, parse(updateCustomerBody, { name: "Hacked" })))).toMatchObject(NOT_FOUND);
    expect(await errorOf(() => updateBill(B_, a.bill.id, parse(updateBillBody, { notes: "Hacked" })))).toMatchObject(NOT_FOUND);
    expect(await errorOf(() => updateTxn(B_, a.expense.id, parse(updateTxnBody, { note: "Hacked" })))).toMatchObject(NOT_FOUND);
    expect(await errorOf(() => updateFund(B_, a.fundId, parse(updateFundBody, { name: "Hacked" })))).toMatchObject(NOT_FOUND);
    expect((await db.customer.findUniqueOrThrow({ where: { id: a.customer.id } })).name).not.toBe("Hacked");
    expect((await db.worker.findUniqueOrThrow({ where: { id: a.worker.id } })).name).not.toBe("Hacked");
    expect((await db.fund.findUniqueOrThrow({ where: { id: a.fundId } })).name).not.toBe("Hacked");
  });

  it("voiding org A's records is NOT_FOUND and leaves them active", async () => {
    const B_ = B.owner;
    expect(await errorOf(() => voidTxnById(B_, a.expense.id, "attack"))).toMatchObject(NOT_FOUND);
    expect(await errorOf(() => voidBill(B_, a.bill.id, "attack"))).toMatchObject(NOT_FOUND);
    expect(await errorOf(() => voidChallan(B_, a.challan.id, "attack"))).toMatchObject(NOT_FOUND);
    expect(await errorOf(() => voidPayment(B_, a.payment.id, "attack"))).toMatchObject(NOT_FOUND);
    expect(await errorOf(() => voidPayable(B_, a.payable.id, "attack"))).toMatchObject(NOT_FOUND);
    for (const [model, id] of [["moneyTxn", a.expense.id], ["bill", a.bill.id], ["challan", a.challan.id], ["payment", a.payment.id], ["payable", a.payable.id]] as const) {
      const row = await (db[model] as unknown as { findUniqueOrThrow(a: { where: { id: string } }): Promise<{ voidedAt: Date | null; status?: string }> }).findUniqueOrThrow({ where: { id } });
      expect(row.voidedAt).toBeNull();
    }
  });

  it("cannot attach org A's records to org B's new rows", async () => {
    const B_ = B.owner;
    // an account, customer or fund that belongs to A is "not found" for B
    const aCash = await cashAccountId(A.owner);
    const bCash = await cashAccountId(B_);
    expect(await errorOf(() => createTxn(B_, parse(createTxnBody, { direction: "OUT", amount: "100", date: "2026-11-12", accountId: aCash, funds: "none" })))).not.toBeNull();
    expect(await errorOf(() => addCustomer(B_).then((c) => c))).toBeNull();
    const { createBill } = await import("@/server/modules/billing/bills");
    const { createBillBody } = await import("@/server/modules/billing/schemas");
    expect(await errorOf(() => createBill(B_, parse(createBillBody, { customerId: a.customer.id, type: "SIMPLE", items: [{ description: "x", qty: "1", rate: "100" }] })))).toMatchObject(NOT_FOUND);
    const { createPayment } = await import("@/server/modules/billing/payments");
    const { createPaymentBody } = await import("@/server/modules/billing/schemas");
    expect(await errorOf(() => createPayment(B_, parse(createPaymentBody, { customerId: a.customer.id, amount: "100", mode: "CASH", date: "2026-11-15", accountId: bCash })))).not.toBeNull();
    expect(await errorOf(() => createTxn(B_, parse(createTxnBody, { direction: "OUT", amount: "100", date: "2026-11-12", accountId: bCash, siteId: a.site.id, funds: "none" })))).not.toBeNull();
  });

  it("a fund link cannot cross organizations", async () => {
    const own = await addExpense(B.owner, "5000", "none");
    const linkType = await B.owner.db.linkType.findFirstOrThrow({ where: { name: "Paid from" } });
    const err = await errorOf(() => createLink(B.owner, { parentTxnId: a.fundTxn.id, childTxnId: own.id, linkTypeId: linkType.id, amount: 5000n } as never));
    expect(err).not.toBeNull();
    expect(await db.txnLink.count({ where: { parentTxnId: a.fundTxn.id, childTxnId: own.id } })).toBe(0);
  });

  it("org A's data is untouched after all of that", async () => {
    expect(await db.worker.count({ where: { orgId: A.id } })).toBe(1);
    expect((await db.moneyTxn.findUniqueOrThrow({ where: { id: a.expense.id } })).voidedAt).toBeNull();
    expect(await db.txnLink.count({ where: { orgId: A.id } })).toBe(0);
  });
});
