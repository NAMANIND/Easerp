import { beforeAll, describe, expect, it } from "vitest";
import { GET as searchRoute } from "@/app/api/v1/search/route";
import { addBill, addCustomer, addSite, addWorker, addFund } from "./world";
import { addMember, call, newAdmin, newOrg, signInAs, uid, type TestOrg } from "./kit";

let org: TestOrg;
const tag = `Zq${uid()}`;
let supervisor: string, clerk: string;

beforeAll(async () => {
  org = await newOrg(await newAdmin());
  const site = await addSite(org.owner, `${tag} Site`);
  await addWorker(org.owner, site.id, "80000", `${tag} Worker`);
  const customer = await addCustomer(org.owner, `${tag} Customer`);
  await addBill(org.owner, customer.id, { type: "SIMPLE", items: [{ description: "x", qty: "1", rate: "100000" }] });
  await addFund(org.owner, "250000", { counterpartyName: `${tag} Payer` });
  supervisor = (await addMember(org.id, "Supervisor")).email;
  clerk = (await addMember(org.id, "Billing clerk")).email;
});

const kinds = async (q: string) => ((await call(searchRoute, { url: `/api/v1/search?q=${encodeURIComponent(q)}` })).json.data as { kind: string }[]).map((g) => g.kind);

describe("global search", () => {
  it("finds records created by the user across areas", async () => {
    await signInAs(org.ownerEmail);
    const k = await kinds(tag);
    for (const x of ["customer", "worker", "site", "fund"]) expect(k).toContain(x);
  });

  it("ignores very short text", async () => {
    await signInAs(org.ownerEmail);
    expect(await kinds("z")).toEqual([]);
  });

  it("finds an entry by its amount", async () => {
    await signInAs(org.ownerEmail);
    expect(await kinds("2,500")).toContain("txn");
  });

  it("only searches what the role may open", async () => {
    await signInAs(supervisor);
    const s = await kinds(tag);
    expect(s).toContain("worker");
    expect(s).not.toContain("customer");
    expect(s).not.toContain("bill");
    await signInAs(clerk);
    const c = await kinds(tag);
    expect(c).toContain("customer");
    expect(c).not.toContain("worker");
  });
});
