import { beforeAll, describe, expect, it } from "vitest";
import { POST as txnRoute } from "@/app/api/v1/txns/route";
import { POST as transferRoute } from "@/app/api/v1/transfers/route";
import { POST as paymentRoute } from "@/app/api/v1/payments/route";
import { POST as challanRoute } from "@/app/api/v1/challans/route";
import { db } from "@/server/db/client";
import { createAccount } from "@/server/modules/money/accounts.service";
import { createAccountBody } from "@/server/modules/money/schemas";
import { call, cashAccountId, newAdmin, newOrg, parse, uid, type TestOrg } from "./kit";
import { addCustomer } from "./world";

let A: TestOrg, B: TestOrg;
let cashA: string, cashB: string;
beforeAll(async () => {
  const admin = await newAdmin();
  A = await newOrg(admin);
  B = await newOrg(admin);
  cashA = await cashAccountId(A.owner);
  cashB = await cashAccountId(B.owner);
});

// Each helper signs in as the right org's owner first (the route reads the cookie).
import { signInAs } from "./kit";
const asA = () => signInAs(A.ownerEmail);
const asB = () => signInAs(B.ownerEmail);
const income = (account: string, amount = "10000") => ({ direction: "IN", amount, date: "2026-11-10", accountId: account, fundType: "OTHER" });
const post = (body: unknown, key?: string) => call(txnRoute, { method: "POST", url: "/api/v1/txns", body, headers: key ? { "idempotency-key": key } : {} });
const txnCount = (orgId: string) => db.moneyTxn.count({ where: { orgId } });

describe("Idempotency-Key", () => {
  it("a repeat with the same key returns the same response and creates nothing new", async () => {
    await asA();
    const key = `k-${uid()}`;
    const before = await txnCount(A.id);
    const first = await post(income(cashA), key);
    const second = await post(income(cashA), key);
    expect(first.status).toBe(201);
    expect(second.status).toBe(201);
    expect((second.json.data as { id: string }).id).toBe((first.json.data as { id: string }).id);
    expect(second.headers.get("idempotent-replay")).toBe("true");
    expect(first.headers.get("idempotent-replay")).toBeNull();
    expect(await txnCount(A.id)).toBe(before + 1);
  });

  it("different keys are different requests; no key means no protection", async () => {
    await asA();
    const before = await txnCount(A.id);
    await post(income(cashA), `k-${uid()}`);
    await post(income(cashA), `k-${uid()}`);
    await post(income(cashA));
    await post(income(cashA));
    expect(await txnCount(A.id)).toBe(before + 4);
  });

  it("the same key on a different endpoint is a conflict, not a silent replay", async () => {
    await asA();
    const key = `k-${uid()}`;
    await post(income(cashA), key);
    const bank = (await createAccount(A.owner, parse(createAccountBody, { name: `Bank ${uid()}`, kind: "BANK" }))) as { id: string };
    const r = await call(transferRoute, { method: "POST", url: "/api/v1/transfers", headers: { "idempotency-key": key }, body: { amount: "100", date: "2026-11-10", fromAccountId: cashA, toAccountId: bank.id } });
    expect(r.status).toBe(409);
    expect(r.json.error?.code).toBe("CONFLICT");
  });

  it("a failed request does not burn the key: fix the request and retry with the same key", async () => {
    await asA();
    const key = `k-${uid()}`;
    const fund = await post({ ...income(cashA, "5000") }, `k-${uid()}`);
    const fundId = (fund.json.data as { id: string }).id;
    // asks for more than the chosen fund holds: the service refuses
    const bad = await post({ direction: "OUT", amount: "9000", date: "2026-11-11", accountId: cashA, funds: [{ fundTxnId: fundId, amount: "9000" }] }, key);
    expect(bad.status).toBe(422);
    const before = await txnCount(A.id);
    const good = await post({ direction: "OUT", amount: "1000", date: "2026-11-11", accountId: cashA, funds: [{ fundTxnId: fundId, amount: "1000" }] }, key);
    expect(good.status).toBe(201);
    expect(good.headers.get("idempotent-replay")).toBeNull();
    expect(await txnCount(A.id)).toBe(before + 1);
  });

  it("a validation error is not cached either", async () => {
    await asA();
    const key = `k-${uid()}`;
    expect((await post({ direction: "IN", amount: "-5" }, key)).status).toBe(400);
    expect((await post(income(cashA), key)).status).toBe(201);
  });

  it("5 identical requests fired at once create exactly one transaction", async () => {
    await asA();
    const key = `k-${uid()}`;
    const before = await txnCount(A.id);
    const results = await Promise.all(Array.from({ length: 5 }, () => post(income(cashA, "7777"), key)));
    const created = results.filter((r) => r.status === 201 && r.headers.get("idempotent-replay") === null);
    expect(created).toHaveLength(1);
    // the rest were either replayed with the same result or told the first is still running
    for (const r of results) expect([201, 409]).toContain(r.status);
    expect(await txnCount(A.id)).toBe(before + 1);
    const ids = new Set(results.filter((r) => r.status === 201).map((r) => (r.json.data as { id: string }).id));
    expect(ids.size).toBe(1);
  });

  it("keys are per organization: the same key in another org runs independently", async () => {
    const key = `k-${uid()}`;
    await asA();
    const a = await post(income(cashA), key);
    await asB();
    const b = await post(income(cashB), key);
    expect(a.status).toBe(201);
    expect(b.status).toBe(201);
    expect((a.json.data as { id: string }).id).not.toBe((b.json.data as { id: string }).id);
    expect(await db.moneyTxn.count({ where: { id: (b.json.data as { id: string }).id, orgId: B.id } })).toBe(1);
  });

  it("an over-long key is rejected", async () => {
    await asA();
    const r = await post(income(cashA), "x".repeat(200));
    expect(r.status).toBe(400);
  });

  it("works on other money endpoints: a double-tapped payment is recorded once, a double-posted challan once", async () => {
    await asA();
    const cust = await addCustomer(A.owner);
    const payKey = `k-${uid()}`;
    const body = { customerId: cust.id, amount: "20000", mode: "CASH", date: "2026-11-15", accountId: cashA };
    const [p1, p2] = [await call(paymentRoute, { method: "POST", url: "/api/v1/payments", body, headers: { "idempotency-key": payKey } }), await call(paymentRoute, { method: "POST", url: "/api/v1/payments", body, headers: { "idempotency-key": payKey } })];
    expect([p1.status, p2.status]).toEqual([201, 201]);
    expect(await db.payment.count({ where: { orgId: A.id, customerId: cust.id } })).toBe(1);

    const chKey = `k-${uid()}`;
    const ch = { customerId: cust.id, bookNo: `B${uid()}`, billNo: "1", date: "2026-11-10", amountOnly: "10000" };
    const c1 = await call(challanRoute, { method: "POST", url: "/api/v1/challans", body: ch, headers: { "idempotency-key": chKey } });
    const c2 = await call(challanRoute, { method: "POST", url: "/api/v1/challans", body: ch, headers: { "idempotency-key": chKey } });
    expect([c1.status, c2.status]).toEqual([201, 201]); // the second is a replay, not a DUPLICATE_CHALLAN error
    expect(await db.challan.count({ where: { orgId: A.id, bookNo: ch.bookNo } })).toBe(1);
  });

  it("a claim that never finished (crash) does not block the key forever", async () => {
    await asA();
    const key = `k-${uid()}`;
    await db.idempotencyKey.create({ data: { orgId: A.id, key, route: "POST /api/v1/txns", createdAt: new Date(Date.now() - 10 * 60_000) } });
    expect((await post(income(cashA), key)).status).toBe(201);
  });

  it("a fresh unfinished claim answers 409 (still running)", async () => {
    await asA();
    const key = `k-${uid()}`;
    await db.idempotencyKey.create({ data: { orgId: A.id, key, route: "POST /api/v1/txns" } });
    const r = await post(income(cashA), key);
    expect(r.status).toBe(409);
  });
});
