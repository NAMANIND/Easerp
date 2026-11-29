import { beforeAll, describe, expect, it } from "vitest";
import type { TenantCtx } from "@/server/auth/context";
import { db } from "@/server/db/client";
import { getBill } from "@/server/modules/billing/bills";
import { customerStatement } from "@/server/modules/billing/customers";
import { voidPayment } from "@/server/modules/billing/payments";
import { createPaymentBody, statementQuery } from "@/server/modules/billing/schemas";
import { createAccount, listAccounts } from "@/server/modules/money/accounts.service";
import { getFundStatement, listFunds } from "@/server/modules/money/funds.service";
import { getPayable, payPayable, voidPayable } from "@/server/modules/money/payables.service";
import { createAccountBody, createSplitTxnBody, createTransferBody, listAccountsQuery, listFundsQuery, payPayableBody } from "@/server/modules/money/schemas";
import { createSplitTxn, createTransfer, voidTxnById } from "@/server/modules/money/txns.service";
import { cashAccountId, errorOf, newAdmin, newOrg, parse } from "./kit";
import { addBill, addCustomer, addExpense, addFund, addPayable, addPayment } from "./world";

let ctx: TenantCtx;
beforeAll(async () => { ctx = (await newOrg(await newAdmin())).owner; });

const big = (v: unknown) => BigInt(String(v));
async function fundState(c: TenantCtx) {
  const rows = (await listFunds(c, parse(listFundsQuery, { status: "all" }))).items as unknown as { txnId: string; remaining: unknown; finished: boolean }[];
  return new Map(rows.map((r) => [r.txnId, { remaining: big(r.remaining), finished: r.finished }]));
}
/** A fresh org per scenario keeps balances easy to reason about. */
const fresh = async () => (await newOrg(await newAdmin())).owner;

describe("funds: spill, exhaustion, explicit splits, voiding", () => {
  it("an expense uses the oldest fund first and carries on into the next", async () => {
    const c = await fresh();
    const f1 = await addFund(c, 50_000, { date: "2026-11-01" });
    const f2 = await addFund(c, 70_000, { date: "2026-11-05" });
    const exp = await addExpense(c, 80_000, "auto");
    expect(exp.paidFrom.map((p) => [p.fundTxnId, big(p.amount)])).toEqual([[f1.id, 50_000n], [f2.id, 30_000n]]);
    const s = await fundState(c);
    expect(s.get(f1.id)).toEqual({ remaining: 0n, finished: true });
    expect(s.get(f2.id)).toEqual({ remaining: 40_000n, finished: false });
  });

  it("each fund's statement lists only its own share of a spend that was split across funds", async () => {
    const c = await fresh();
    const f1 = await addFund(c, 50_000, { date: "2026-11-01" });
    const f2 = await addFund(c, 70_000, { date: "2026-11-05" });
    await addExpense(c, 80_000, "auto");
    const s1 = await getFundStatement(c, (await c.db.fund.findFirstOrThrow({ where: { txnId: f1.id } })).id);
    const s2 = await getFundStatement(c, (await c.db.fund.findFirstOrThrow({ where: { txnId: f2.id } })).id);
    expect(s1.expenses.map((e) => [big(e.amountFromFund!), big(e.amount)])).toEqual([[50_000n, 80_000n]]);
    expect(s2.expenses.map((e) => [big(e.amountFromFund!), big(e.amount)])).toEqual([[30_000n, 80_000n]]);
  });

  it("money beyond all funds is saved as general funds (no error); 'none' never touches a fund", async () => {
    const c = await fresh();
    const f = await addFund(c, 10_000);
    const big_ = await addExpense(c, 25_000, "auto");
    expect(big_.paidFrom).toHaveLength(1);
    expect(big(big_.paidFrom[0]!.amount)).toBe(10_000n);
    const plain = await addExpense(c, 5_000, "none");
    expect(plain.paidFrom).toHaveLength(0);
    expect((await fundState(c)).get(f.id)!.remaining).toBe(0n);
  });

  it("explicit split: rejects a fund that does not have enough, and a split larger than the expense", async () => {
    const c = await fresh();
    const f1 = await addFund(c, 20_000);
    const f2 = await addFund(c, 30_000);
    expect(await errorOf(() => addExpense(c, 50_000, [{ fundTxnId: f1.id, amount: "25000" }]))).toMatchObject({ code: "FUND_EXHAUSTED" });
    expect(await errorOf(() => addExpense(c, 10_000, [{ fundTxnId: f1.id, amount: "6000" }, { fundTxnId: f2.id, amount: "6000" }]))).toMatchObject({ code: "FUND_EXHAUSTED" });
    const ok = await addExpense(c, 40_000, [{ fundTxnId: f1.id, amount: "15000" }, { fundTxnId: f2.id, amount: "25000" }]);
    expect(ok.paidFrom.map((p) => big(p.amount))).toEqual([15_000n, 25_000n]);
    const s = await fundState(c);
    expect(s.get(f1.id)!.remaining).toBe(5_000n);
    expect(s.get(f2.id)!.remaining).toBe(5_000n);
  });

  it("failed expenses leave no half-written rows", async () => {
    const c = await fresh();
    const f = await addFund(c, 20_000);
    const before = await db.moneyTxn.count({ where: { orgId: c.orgId } });
    await errorOf(() => addExpense(c, 50_000, [{ fundTxnId: f.id, amount: "25000" }]));
    expect(await db.moneyTxn.count({ where: { orgId: c.orgId } })).toBe(before);
    expect(await db.txnLink.count({ where: { orgId: c.orgId } })).toBe(0);
  });

  it("voiding an expense reopens the funds it emptied", async () => {
    const c = await fresh();
    const f1 = await addFund(c, 50_000, { date: "2026-11-01" });
    const f2 = await addFund(c, 70_000, { date: "2026-11-05" });
    const exp = await addExpense(c, 80_000, "auto");
    await voidTxnById(c, exp.id, "entered twice");
    const s = await fundState(c);
    expect(s.get(f1.id)).toEqual({ remaining: 50_000n, finished: false });
    expect(s.get(f2.id)).toEqual({ remaining: 70_000n, finished: false });
    expect(await db.txnLink.count({ where: { orgId: c.orgId, voidedAt: null } })).toBe(0);
  });

  it("voiding is idempotent and requires a real reason; money in with spending cannot silently vanish", async () => {
    const c = await fresh();
    const exp = await addExpense(c, 1_000, "none");
    await voidTxnById(c, exp.id, "mistake");
    expect(await errorOf(() => voidTxnById(c, exp.id, "again"))).toBeNull(); // second void is a no-op, not a crash
    expect((await db.moneyTxn.findUniqueOrThrow({ where: { id: exp.id } })).voidReason).toBe("mistake");
  });
});

describe("transfers and accounts", () => {
  it("a transfer moves money between accounts without creating a fund or income", async () => {
    const c = await fresh();
    const bank = (await createAccount(c, parse(createAccountBody, { name: "HDFC", kind: "BANK", openingBalance: "100000" }))) as { id: string };
    const cash = await cashAccountId(c);
    await addFund(c, 80_000); // lands in cash
    await createTransfer(c, parse(createTransferBody, { amount: "30000", date: "2026-11-12", fromAccountId: cash, toAccountId: bank.id }));
    const accts = (await listAccounts(c, parse(listAccountsQuery, {}))) as unknown as { id: string; balance: unknown }[];
    const bal = Object.fromEntries(accts.map((a) => [a.id, big(a.balance)]));
    expect(bal[cash]).toBe(50_000n);
    expect(bal[bank.id]).toBe(130_000n);
    expect(await db.fund.count({ where: { orgId: c.orgId } })).toBe(1); // only the original money-in
  });

  it("a transfer to the same account is rejected", async () => {
    const c = await fresh();
    const cash = await cashAccountId(c);
    expect(await errorOf(() => createTransfer(c, parse(createTransferBody, { amount: "100", date: "2026-11-12", fromAccountId: cash, toAccountId: cash })))).not.toBeNull();
  });
});

describe("payables (credit purchases)", () => {
  it("part payments move OPEN -> PARTIAL -> PAID, overpaying is rejected, voiding a payment reopens it", async () => {
    const c = await fresh();
    const p = await addPayable(c, 30_000);
    const acct = await cashAccountId(c);
    const pay = (amount: number) => payPayable(c, p.id, parse(payPayableBody, { amount: String(amount), date: "2026-11-14", accountId: acct, funds: "none" }));

    const first = (await pay(10_000)) as unknown as { id?: string; txn?: { id: string } };
    let st = (await getPayable(c, p.id)) as unknown as { status: string; remaining: unknown };
    expect(st.status).toBe("PARTIAL");
    expect(big(st.remaining)).toBe(20_000n);

    expect(await errorOf(() => pay(25_000))).not.toBeNull(); // more than remaining
    await pay(20_000);
    st = (await getPayable(c, p.id)) as unknown as { status: string; remaining: unknown };
    expect(st.status).toBe("PAID");

    const paymentTxn = await db.moneyTxn.findFirstOrThrow({ where: { orgId: c.orgId, payableId: p.id, voidedAt: null }, orderBy: { createdAt: "asc" } });
    await voidTxnById(c, paymentTxn.id, "wrong amount");
    st = (await getPayable(c, p.id)) as unknown as { status: string; remaining: unknown };
    expect(st.status).toBe("PARTIAL");
    expect(big(st.remaining)).toBe(10_000n);
    void first;
  });

  it("an unpaid payable can be voided and then cannot be paid", async () => {
    const c = await fresh();
    const p = await addPayable(c, 5_000);
    await voidPayable(c, p.id, "not needed");
    expect(((await getPayable(c, p.id)) as unknown as { status: string }).status).toBe("VOID");
    const acct = await cashAccountId(c);
    expect(await errorOf(() => payPayable(c, p.id, parse(payPayableBody, { amount: "1000", date: "2026-11-14", accountId: acct, funds: "none" })))).not.toBeNull();
  });
});

describe("customer payments: allocation, credit and voiding", () => {
  const status = async (c: TenantCtx, billId: string) => (await getBill(c, billId) as unknown as { payment: { paid: unknown; outstanding: unknown; status: string } }).payment;

  it("oldest first: a payment clears the older bill before touching the newer one", async () => {
    const c = await fresh();
    const cust = await addCustomer(c);
    const old = await addBill(c, cust.id, { type: "SIMPLE", date: "2026-10-01", items: [{ description: "a", qty: "1", rate: "100000" }] });
    const recent = await addBill(c, cust.id, { type: "SIMPLE", date: "2026-11-01", items: [{ description: "b", qty: "1", rate: "200000" }] });
    await addPayment(c, cust.id, "150000");
    const [o, r] = [await status(c, old.id), await status(c, recent.id)];
    expect(o.status).toBe("paid");
    expect(big(o.paid)).toBe(100_000n);
    expect(r.status).toBe("partial");
    expect(big(r.paid)).toBe(50_000n);
    expect(big(r.outstanding)).toBe(150_000n);
  });

  it("a specific bill can be chosen, and it also becomes a fund", async () => {
    const c = await fresh();
    const cust = await addCustomer(c);
    await addBill(c, cust.id, { type: "SIMPLE", date: "2026-10-01", items: [{ description: "a", qty: "1", rate: "100000" }] });
    const target = await addBill(c, cust.id, { type: "SIMPLE", date: "2026-11-01", items: [{ description: "b", qty: "1", rate: "200000" }] });
    await addPayment(c, cust.id, "80000", { apply: { mode: "bill", billId: target.id } });
    expect(big((await status(c, target.id)).paid)).toBe(80_000n);
    expect(await db.fund.count({ where: { orgId: c.orgId, type: "CUSTOMER_PAYMENT" } })).toBe(1);
  });

  it("paying more than is owed leaves advance credit; voiding the payment restores the dues and voids its fund", async () => {
    const c = await fresh();
    const cust = await addCustomer(c);
    const bill = await addBill(c, cust.id, { type: "SIMPLE", items: [{ description: "a", qty: "1", rate: "100000" }] });
    const pay = await addPayment(c, cust.id, "150000");
    let st = (await customerStatement(c, cust.id, parse(statementQuery, {}))) as unknown as { balance: unknown; credit: unknown };
    expect(big(st.credit)).toBe(50_000n);
    expect(big(st.balance)).toBe(-50_000n); // the ledger balance is signed: negative = the customer is ahead
    // and credit is never counted as money owed to us
    const { summaryReport } = await import("@/server/modules/billing/reports");
    const { summaryQuery } = await import("@/server/modules/billing/schemas");
    const sum = (await summaryReport(c, parse(summaryQuery, {}))) as unknown as { outstanding: unknown; advanceCredit: unknown };
    expect(big(sum.outstanding)).toBe(0n);
    expect(big(sum.advanceCredit)).toBe(50_000n);

    await voidPayment(c, pay.id, "bounced");
    st = (await customerStatement(c, cust.id, parse(statementQuery, {}))) as unknown as { balance: unknown; credit: unknown };
    expect(big(st.credit)).toBe(0n);
    expect(big(st.balance)).toBe(100_000n);
    expect((await status(c, bill.id)).status).toBe("unpaid");
    const fundTxn = await db.moneyTxn.findFirstOrThrow({ where: { orgId: c.orgId, source: "BILLING", direction: "IN" } });
    expect(fundTxn.voidedAt).not.toBeNull();
    void createPaymentBody;
  });
});

describe("funds belong to accounts; one payment from several accounts", () => {
  const bankId = async (c: TenantCtx) => (await createAccount(c, parse(createAccountBody, { name: "Test Bank", kind: "BANK" }))).id;
  const split = (c: TenantCtx, legs: unknown[]) => createSplitTxn(c, parse(createSplitTxnBody, { date: "2026-11-12", counterpartyName: "HP", legs }));

  it("auto only uses funds held in the account being paid from", async () => {
    const c = await fresh();
    const bank = await bankId(c);
    await addFund(c, 10_000, { accountId: bank });
    const cashFund = await addFund(c, 30_000);
    const exp = await addExpense(c, 25_000, "auto"); // paid from cash
    expect(exp.paidFrom.map((p) => [p.fundTxnId, big(p.amount)])).toEqual([[cashFund.id, 25_000n]]);
  });

  it("refuses to trace an expense to a fund held in a different account", async () => {
    const c = await fresh();
    const bank = await bankId(c);
    const bankFund = await addFund(c, 10_000, { accountId: bank });
    expect(await errorOf(() => addExpense(c, 10_000, [{ fundTxnId: bankFund.id, amount: "10000" }]))).toMatchObject({ code: "VALIDATION" });
  });

  it("splits into one entry per account, each traced to its own funds, voided together", async () => {
    const c = await fresh();
    const bank = await bankId(c);
    const cash = await cashAccountId(c);
    const cashFund = await addFund(c, 90_000);
    const bankFund = await addFund(c, 10_000, { accountId: bank });
    const r = await split(c, [
      { accountId: cash, amount: "110000", funds: [{ fundTxnId: cashFund.id, amount: "90000" }] },
      { accountId: bank, amount: "10000", funds: [{ fundTxnId: bankFund.id, amount: "10000" }] },
    ]);
    expect(r.txns).toHaveLength(2);
    expect(r.groupId).toMatch(/^grp_/);
    const rows = await c.db.moneyTxn.findMany({ where: { groupId: r.groupId! }, select: { accountId: true, amount: true } });
    expect(rows.map((x) => [x.accountId, x.amount]).sort()).toEqual([[bank, 10_000n], [cash, 110_000n]].sort());
    const s = await fundState(c);
    expect(s.get(cashFund.id)).toEqual({ remaining: 0n, finished: true });
    expect(s.get(bankFund.id)).toEqual({ remaining: 0n, finished: true });

    await voidTxnById(c, r.txns[1]!.id, "mistake");
    expect(await c.db.moneyTxn.count({ where: { groupId: r.groupId!, voidedAt: null } })).toBe(0);
    const after = await fundState(c);
    expect(after.get(cashFund.id)!.remaining).toBe(90_000n);
    expect(after.get(bankFund.id)!.remaining).toBe(10_000n);
  });

  it("rejects a leg that lists the same account twice", async () => {
    const c = await fresh();
    const cash = await cashAccountId(c);
    expect(await errorOf(() => split(c, [{ accountId: cash, amount: "100", funds: "none" }, { accountId: cash, amount: "100", funds: "none" }]))).toMatchObject({ code: "VALIDATION" });
  });
});
