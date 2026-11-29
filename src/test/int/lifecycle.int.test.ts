import { describe, expect, it } from "vitest";
import { createCustomer, deleteCustomer, listCustomers, updateCustomer } from "@/server/modules/billing/customers";
import { createCustomerBody, listCustomersQuery, updateCustomerBody } from "@/server/modules/billing/schemas";
import { advanceBody, createWorkerBody } from "@/server/modules/payroll/schemas";
import { giveAdvance } from "@/server/modules/payroll/ledger.service";
import { createWorker, deleteWorker } from "@/server/modules/payroll/workers.service";
import { errorOf, newAdmin, newOrg, parse } from "./kit";

describe("archive and delete: history is never lost", () => {
  it("a customer added by mistake can be deleted; one with an opening balance cannot", async () => {
    const { owner: c } = await newOrg(await newAdmin());
    const oops = (await createCustomer(c, parse(createCustomerBody, { name: "Oops" }))) as { id: string };
    await deleteCustomer(c, oops.id);
    expect((await errorOf(() => deleteCustomer(c, oops.id)))?.code).toBe("NOT_FOUND");

    const owes = (await createCustomer(c, parse(createCustomerBody, { name: "Old dues", openingBalance: "500000" }))) as { id: string };
    expect((await errorOf(() => deleteCustomer(c, owes.id)))?.code).toBe("INVALID_STATE");
  });

  it("archiving hides a customer from the working list but keeps it under All and Archived", async () => {
    const { owner: c } = await newOrg(await newAdmin());
    const a = (await createCustomer(c, parse(createCustomerBody, { name: "Keep me" }))) as { id: string };
    await updateCustomer(c, a.id, parse(updateCustomerBody, { active: false }));
    const q = (o: object) => parse(listCustomersQuery, { limit: "100", ...o });
    const names = async (o: object) => (await listCustomers(c, q(o))).items.map((x) => x.name);
    expect(await names({ active: "true" })).not.toContain("Keep me");
    expect(await names({ active: "false" })).toContain("Keep me");
    expect(await names({})).toContain("Keep me");
    await updateCustomer(c, a.id, parse(updateCustomerBody, { active: true }));
    expect(await names({ active: "true" })).toContain("Keep me");
  });

  it("a worker with advance history cannot be deleted; a fresh one can", async () => {
    const { owner: c } = await newOrg(await newAdmin());
    const fresh = (await createWorker(c, parse(createWorkerBody, { name: "Mistake", sites: [] }))) as { id: string };
    await deleteWorker(c, fresh.id);
    const used = (await createWorker(c, parse(createWorkerBody, { name: "Has history", sites: [] }))) as { id: string };
    await giveAdvance(c, used.id, parse(advanceBody, { amount: "10000", funds: "none" }));
    expect((await errorOf(() => deleteWorker(c, used.id)))?.code).toBe("INVALID_STATE");
  });
});
