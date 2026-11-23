import { beforeAll, describe, expect, it } from "vitest";
import { GET as listWorkersRoute } from "@/app/api/v1/workers/route";
import { POST as advanceRoute } from "@/app/api/v1/workers/[id]/advances/route";
import { POST as payoutRoute } from "@/app/api/v1/workers/[id]/payouts/route";
import { POST as challanRoute } from "@/app/api/v1/challans/route";
import { POST as paymentRoute } from "@/app/api/v1/payments/route";
import { POST as billRoute } from "@/app/api/v1/bills/route";
import { POST as voidBillRoute } from "@/app/api/v1/bills/[id]/void/route";
import { POST as txnRoute } from "@/app/api/v1/txns/route";
import { POST as splitRoute } from "@/app/api/v1/txns/split/route";
import { POST as previewBillRoute } from "@/app/api/v1/bills/preview/route";
import { POST as customerRoute } from "@/app/api/v1/customers/route";
import { POST as categoryRoute } from "@/app/api/v1/categories/route";
import { POST as siteRoute } from "@/app/api/v1/sites/route";
import { POST as workerRoute } from "@/app/api/v1/workers/route";
import { POST as contractRoute } from "@/app/api/v1/contracts/route";
import { POST as linkRoute } from "@/app/api/v1/txn-links/route";
import { PATCH as settingsRoute } from "@/app/api/v1/settings/route";
import { GET as membersRoute } from "@/app/api/v1/members/route";
import { GET as meRoute } from "@/app/api/v1/me/route";
import { db } from "@/server/db/client";
import { endImpersonation, setOrgStatus, startImpersonation } from "@/server/modules/orgs/service";
import { addBill, addCustomer, addSite, addWorker } from "./world";
import { addMember, call, cashAccountId, clearCookies, newAdmin, newOrg, signInAs, uid, type TestOrg } from "./kit";

let org: TestOrg;
let worker: { id: string }, customer: { id: string }, bill: { id: string }, cash: string;
let viewer: string, supervisor: string, clerk: string, accountant: string;

beforeAll(async () => {
  const admin = await newAdmin();
  org = await newOrg(admin);
  const site = await addSite(org.owner);
  worker = await addWorker(org.owner, site.id);
  customer = await addCustomer(org.owner);
  bill = await addBill(org.owner, customer.id, { type: "SIMPLE", items: [{ description: "x", qty: "1", rate: "100000" }] });
  cash = await cashAccountId(org.owner);
  viewer = (await addMember(org.id, "Viewer")).email;
  supervisor = (await addMember(org.id, "Supervisor")).email;
  clerk = (await addMember(org.id, "Billing clerk")).email;
  accountant = (await addMember(org.id, "Accountant")).email;
});

const code = (r: { json: { error?: { code: string } } }) => r.json.error?.code;
const challanBody = () => ({ customerId: customer.id, bookNo: `B${uid()}`, billNo: "1", date: "2026-11-10", amountOnly: "10000" });

describe("permission matrix (real route handlers, real roles)", () => {
  it("Viewer can read but cannot write anything", async () => {
    await signInAs(viewer);
    expect((await call(listWorkersRoute)).status).toBe(200);
    expect(code(await call(advanceRoute, { method: "POST", body: { amount: "1000" }, params: { id: worker.id } }))).toBe("FORBIDDEN");
    expect(code(await call(payoutRoute, { method: "POST", body: { mode: "custom", amount: "100" }, params: { id: worker.id } }))).toBe("FORBIDDEN");
    expect(code(await call(challanRoute, { method: "POST", body: challanBody() }))).toBe("FORBIDDEN");
    expect(code(await call(paymentRoute, { method: "POST", body: { customerId: customer.id, amount: "100", mode: "CASH", date: "2026-11-15", accountId: cash } }))).toBe("FORBIDDEN");
    expect(code(await call(billRoute, { method: "POST", body: { customerId: customer.id, type: "SIMPLE", items: [{ description: "x", qty: "1", rate: "100" }] } }))).toBe("FORBIDDEN");
    expect(code(await call(txnRoute, { method: "POST", body: { direction: "IN", amount: "100", date: "2026-11-10", accountId: cash, fundType: "OTHER" } }))).toBe("FORBIDDEN");
    expect(code(await call(txnRoute, { method: "POST", body: { direction: "OUT", amount: "100", date: "2026-11-10", accountId: cash } }))).toBe("FORBIDDEN");
    expect(code(await call(settingsRoute, { method: "PATCH", body: { simpleMode: true } }))).toBe("FORBIDDEN");
    expect(code(await call(membersRoute))).toBe("FORBIDDEN");
  });

  it("Supervisor can give advances and add small expenses, but not pay wages, receive money or bill", async () => {
    await signInAs(supervisor);
    expect((await call(advanceRoute, { method: "POST", body: { amount: "1000" }, params: { id: worker.id } })).status).toBe(201);
    expect(code(await call(payoutRoute, { method: "POST", body: { mode: "custom", amount: "100" }, params: { id: worker.id } }))).toBe("FORBIDDEN");
    expect((await call(txnRoute, { method: "POST", body: { direction: "OUT", amount: "100", date: "2026-11-10", accountId: cash, funds: "none" } })).status).toBe(201);
    expect(code(await call(txnRoute, { method: "POST", body: { direction: "IN", amount: "100", date: "2026-11-10", accountId: cash, fundType: "OTHER" } }))).toBe("FORBIDDEN");
    expect(code(await call(challanRoute, { method: "POST", body: challanBody() }))).toBe("FORBIDDEN");
    expect(code(await call(settingsRoute, { method: "PATCH", body: { simpleMode: true } }))).toBe("FORBIDDEN");
  });

  it("Billing clerk can add challans, payments and bills, but cannot void a bill, pay wages or spend money", async () => {
    await signInAs(clerk);
    expect((await call(challanRoute, { method: "POST", body: challanBody() })).status).toBe(201);
    expect((await call(paymentRoute, { method: "POST", body: { customerId: customer.id, amount: "1000", mode: "CASH", date: "2026-11-15", accountId: cash } })).status).toBe(201);
    expect((await call(billRoute, { method: "POST", body: { customerId: customer.id, type: "SIMPLE", items: [{ description: "y", qty: "1", rate: "5000" }] } })).status).toBe(201);
    expect(code(await call(voidBillRoute, { method: "POST", body: { reason: "no reason" }, params: { id: bill.id } }))).toBe("FORBIDDEN");
    expect(code(await call(txnRoute, { method: "POST", body: { direction: "OUT", amount: "100", date: "2026-11-10", accountId: cash } }))).toBe("FORBIDDEN");
    expect(code(await call(payoutRoute, { method: "POST", body: { mode: "custom", amount: "100" }, params: { id: worker.id } }))).toBe("FORBIDDEN");
  });

  it("Accountant can do money work but not change settings or manage the team", async () => {
    await signInAs(accountant);
    expect((await call(txnRoute, { method: "POST", body: { direction: "IN", amount: "5000", date: "2026-11-10", accountId: cash, fundType: "OTHER" } })).status).toBe(201);
    expect(code(await call(settingsRoute, { method: "PATCH", body: { simpleMode: true } }))).toBe("FORBIDDEN");
    expect(code(await call(membersRoute))).toBe("FORBIDDEN");
  });

  it("Owner can change settings and see the team", async () => {
    await signInAs(org.ownerEmail);
    expect((await call(settingsRoute, { method: "PATCH", body: { simpleMode: false } })).status).toBe(200);
    expect((await call(membersRoute)).status).toBe(200);
  });

  it("a request with no cookie is UNAUTHENTICATED", async () => {
    clearCookies();
    const r = await call(listWorkersRoute);
    expect(r.status).toBe(401);
    expect(code(r)).toBe("UNAUTHENTICATED");
  });
});

describe("the things the New entry form and its drop-downs can create", () => {
  const split = () => ({ date: "2026-11-10", counterpartyName: "HP", legs: [{ accountId: cash, amount: "100", funds: "none" }] });
  const preview = () => ({ customerId: customer.id, type: "SIMPLE", items: [{ description: "x", qty: "1", rate: "100" }] });

  it("Viewer is refused every one of them", async () => {
    await signInAs(viewer);
    for (const [route, body] of [[splitRoute, split()], [previewBillRoute, preview()], [customerRoute, { name: "V" }], [categoryRoute, { name: "V" }], [siteRoute, { name: "V" }], [workerRoute, { name: "V" }], [contractRoute, { name: "V" }]] as const) {
      expect(code(await call(route, { method: "POST", body }))).toBe("FORBIDDEN");
    }
  });

  it("Supervisor can spend (including split payments) and make contracts, but cannot create customers, categories, sites or workers, preview bills or link funds", async () => {
    await signInAs(supervisor);
    expect((await call(splitRoute, { method: "POST", body: split() })).status).toBe(201);
    expect((await call(contractRoute, { method: "POST", body: { name: `C ${uid()}` } })).status).toBe(201);
    for (const [route, body] of [[customerRoute, { name: "S" }], [categoryRoute, { name: "S" }], [siteRoute, { name: "S" }], [workerRoute, { name: "S" }], [previewBillRoute, preview()]] as const) {
      expect(code(await call(route, { method: "POST", body }))).toBe("FORBIDDEN");
    }
    expect(code(await call(linkRoute, { method: "POST", body: { parentTxnId: "x", childTxnId: "y", linkTypeId: "z", amount: "1" } }))).toBe("FORBIDDEN");
  });

  it("Billing clerk can add customers and preview bills, but cannot spend, split payments, or create workers, sites, categories or contracts", async () => {
    await signInAs(clerk);
    expect((await call(customerRoute, { method: "POST", body: { name: `K ${uid()}` } })).status).toBe(201);
    expect((await call(previewBillRoute, { method: "POST", body: preview() })).status).toBe(200);
    for (const [route, body] of [[splitRoute, split()], [workerRoute, { name: "K" }], [siteRoute, { name: "K" }], [categoryRoute, { name: "K" }], [contractRoute, { name: "K" }]] as const) {
      expect(code(await call(route, { method: "POST", body }))).toBe("FORBIDDEN");
    }
  });
});

describe("modules, suspension and read-only sessions", () => {
  it("a disabled module blocks its routes with MODULE_DISABLED but not other modules", async () => {
    const admin = org.admin;
    const money = await newOrg(admin, { modules: ["MONEY"] });
    await signInAs(money.ownerEmail);
    const r = await call(listWorkersRoute);
    expect(r.status).toBe(403);
    expect(code(r)).toBe("MODULE_DISABLED");
    expect(code(await call(challanRoute, { method: "POST", body: challanBody() }))).toBe("MODULE_DISABLED");
    expect((await call(txnRoute, { method: "POST", body: { direction: "IN", amount: "100", date: "2026-11-10", accountId: await cashAccountId(money.owner), fundType: "OTHER" } })).status).toBe(201);
    const me = (await call(meRoute)).json.data as { modules: string[]; permissions: string[] };
    expect(me.modules).toEqual(["MONEY"]);
    expect(me.permissions.some((p) => p.startsWith("payroll:"))).toBe(false);
  });

  it("a suspended organization gets ORG_SUSPENDED; suspending through admin also signs everyone out", async () => {
    const admin = org.admin;
    const o = await newOrg(admin);
    const member = await addMember(o.id, "Viewer");
    await db.organization.update({ where: { id: o.id }, data: { status: "SUSPENDED" } }); // sessions still exist
    const r = await call(listWorkersRoute);
    expect(r.status).toBe(403);
    expect(code(r)).toBe("ORG_SUSPENDED");
    await db.organization.update({ where: { id: o.id }, data: { status: "ACTIVE" } });

    await signInAs(member.email);
    await setOrgStatus(admin, o.id, "SUSPENDED", "test suspension");
    const after = await call(listWorkersRoute);
    expect(after.status).toBe(401); // its sessions were deleted
    expect(await db.session.count({ where: { activeOrgId: o.id, kind: "TENANT" } })).toBe(0);
  });

  it("read-only 'view as org' can read but every write is blocked", async () => {
    const admin = org.admin;
    const o = await newOrg(admin);
    const site = await addSite(o.owner);
    const w = await addWorker(o.owner, site.id);
    clearCookies();
    await startImpersonation(admin, o.id, { reason: "support check", readOnly: true }, { ip: "ip-imp" });
    const me = await call(meRoute);
    expect(me.status).toBe(200);
    expect((me.json.data as { readOnly: boolean; impersonating: boolean }).readOnly).toBe(true);
    expect((await call(listWorkersRoute)).status).toBe(200);
    const write = await call(advanceRoute, { method: "POST", body: { amount: "1000" }, params: { id: w.id } });
    expect(write.status).toBe(403);
    expect(code(write)).toBe("READ_ONLY_SESSION");
    expect(code(await call(settingsRoute, { method: "PATCH", body: { simpleMode: true } }))).toBe("READ_ONLY_SESSION");

    await endImpersonation(admin);
    expect((await call(listWorkersRoute)).status).toBe(401); // the view-as session is gone
  });

  it("a writable 'view as org' session may write and is audited as an admin action", async () => {
    const admin = org.admin;
    const o = await newOrg(admin);
    const site = await addSite(o.owner);
    const w = await addWorker(o.owner, site.id);
    clearCookies();
    await startImpersonation(admin, o.id, { reason: "fix on behalf of client", readOnly: false }, { ip: "ip-imp2" });
    const r = await call(advanceRoute, { method: "POST", body: { amount: "1000" }, params: { id: w.id } });
    expect(r.status).toBe(201);
    const row = await db.auditLog.findFirstOrThrow({ where: { orgId: o.id, action: "payroll.advance" } });
    expect(row.actorIsAdmin).toBe(true);
    // and a site created in the same session is flagged too (this used to be missed)
    const { createSite } = await import("@/server/modules/core/service");
    const impersonated = await (await import("@/server/auth/context")).loadTenantCtx();
    await createSite(impersonated, { name: `Imp ${uid()}` });
    expect((await db.auditLog.findFirstOrThrow({ where: { orgId: o.id, action: "site.create" }, orderBy: { createdAt: "desc" } })).actorIsAdmin).toBe(true);
    await endImpersonation(admin);
  });
});
