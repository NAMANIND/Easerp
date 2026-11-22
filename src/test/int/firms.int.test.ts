import { describe, expect, it } from "vitest";
import { loadTenantCtx, type TenantCtx } from "@/server/auth/context";
import { db } from "@/server/db/client";
import { acceptInvite } from "@/server/modules/auth/service";
import { updateClient } from "@/server/modules/clients/service";
import { switchOrg } from "@/server/modules/core/service";
import { addFirmMember, clientPeople, createFirm, firmTeam, inviteToFirm, listFirms, renameFirm, updateFirmMember } from "@/server/modules/firms/service";
import { createOrg, setOrgStatus } from "@/server/modules/orgs/service";
import { addMember, errorOf, newAdmin, newOrg, PASSWORD, uid } from "./kit";
import { addBill, addCustomer } from "./world";

const fresh = async () => { const admin = await newAdmin(); return { admin, org: await newOrg(admin) }; };
/** Sign the same person into another firm and get a context for it. */
const inFirm = async (ctx: TenantCtx, firmId: string) => { await switchOrg(ctx, firmId); return loadTenantCtx(); };
const simple = { type: "SIMPLE" as const, items: [{ description: "Cement", qty: "1", rate: "100000" }] };

describe("firms: one client, up to three separate firms", () => {
  it("the first firm is the primary firm of its own client", async () => {
    const { org } = await fresh();
    const o = await db.organization.findUniqueOrThrow({ where: { id: org.id }, include: { client: true } });
    expect(o.isPrimary).toBe(true);
    expect(o.client.maxFirms).toBe(3);
    expect(org.owner.isPrimary).toBe(true);
  });

  it("the primary owner adds a firm on their own: it has its own setup and they are its Owner", async () => {
    const { org } = await fresh();
    const firm = await createFirm(org.owner, { name: `Second Firm ${uid()}` });
    expect(firm.isPrimary).toBe(false);
    const row = await db.organization.findUniqueOrThrow({ where: { id: firm.id }, include: { roles: true, series: true, modules: true } });
    expect(row.clientId).toBe(org.owner.clientId);
    expect(row.roles.map((r) => r.name)).toContain("Owner");
    expect(row.series.map((s) => s.key).sort()).toEqual(["BILL", "PAYSLIP"]);
    const m = await db.membership.findFirstOrThrow({ where: { orgId: firm.id, userId: org.owner.user.id }, include: { role: true } });
    expect(m.role.name).toBe("Owner");
    const list = await listFirms(org.owner);
    expect(list.firms.map((f) => f.name)).toContain(firm.name);
    expect(list.cap).toMatchObject({ max: 3, used: 2, canAdd: true });
  });

  it("a client can have at most 3 firms; a 4th is refused; archiving frees a place", async () => {
    const { org, admin } = await fresh();
    await createFirm(org.owner, { name: `A ${uid()}` });
    const b = await createFirm(org.owner, { name: `B ${uid()}` });
    expect(await errorOf(() => createFirm(org.owner, { name: `C ${uid()}` }))).toMatchObject({ code: "INVALID_STATE" });
    await setOrgStatus(admin, b.id, "ARCHIVED", "closed down");
    expect(await errorOf(() => createFirm(org.owner, { name: `C ${uid()}` }))).toBeNull();
  });

  it("only the primary firm's Owner can add firms or manage other firms' teams", async () => {
    const { org } = await fresh();
    const second = await createFirm(org.owner, { name: `Second ${uid()}` });
    for (const role of ["Viewer", "Accountant", "Supervisor"]) {
      const m = await addMember(org.id, role);
      expect(await errorOf(() => createFirm(m.ctx, { name: `X ${uid()}` })), role).toMatchObject({ code: "FORBIDDEN" });
      expect(await errorOf(() => firmTeam(m.ctx, second.id)), role).toMatchObject({ code: "FORBIDDEN" });
    }
    // The Owner of an ADDITIONAL firm is not the client's admin.
    const secondOwnerRole = await db.role.findFirstOrThrow({ where: { orgId: second.id, name: "Owner" } });
    const email = `second-owner-${uid()}@test.local`;
    const inv = await inviteToFirm(org.owner, second.id, { email, roleId: secondOwnerRole.id });
    await acceptInvite({ token: inv.token, name: "Second owner", password: PASSWORD }, { ip: `ip-${uid()}` });
    const asSecondOwner = await loadTenantCtx();
    expect(asSecondOwner.orgId).toBe(second.id);
    expect(await errorOf(() => createFirm(asSecondOwner, { name: `Y ${uid()}` }))).toMatchObject({ code: "FORBIDDEN" });
  });

  it("firms are completely separate: data and bill numbers do not mix", async () => {
    const { org } = await fresh();
    const second = await createFirm(org.owner, { name: `Second ${uid()}` });
    const cust = await addCustomer(org.owner);
    const billA = await addBill(org.owner, cust.id, simple);
    const firmB = await inFirm(org.owner, second.id);
    expect(await firmB.db.customer.count()).toBe(0);
    expect(await errorOf(() => addBill(firmB, cust.id, simple))).not.toBeNull(); // firm A's customer does not exist here
    const custB = await addCustomer(firmB);
    const billB = await addBill(firmB, custB.id, simple);
    expect(String(billA.number)).toBe(String(billB.number)); // both firms start their own INV-0001
    const back = await inFirm(firmB, org.id);
    expect(await back.db.customer.count()).toBe(1);
  });

  it("adds a person from one firm to another with a role there; not people from other clients", async () => {
    const { org } = await fresh();
    const other = await fresh();
    const second = await createFirm(org.owner, { name: `Second ${uid()}` });
    const viewer = await addMember(org.id, "Viewer");
    const supRole = await db.role.findFirstOrThrow({ where: { orgId: second.id, name: "Supervisor" } });
    await addFirmMember(org.owner, second.id, { userId: viewer.userId, roleId: supRole.id });
    const m = await db.membership.findFirstOrThrow({ where: { orgId: second.id, userId: viewer.userId }, include: { role: true } });
    expect(m.role.name).toBe("Supervisor");
    expect(await errorOf(() => addFirmMember(org.owner, second.id, { userId: viewer.userId, roleId: supRole.id }))).toMatchObject({ code: "CONFLICT" });
    expect((await clientPeople(org.owner)).map((p) => p.user.id)).toContain(viewer.userId);

    const stranger = await db.membership.findFirstOrThrow({ where: { orgId: other.org.id }, select: { userId: true } });
    expect(await errorOf(() => addFirmMember(org.owner, second.id, { userId: stranger.userId, roleId: supRole.id }))).toMatchObject({ code: "NOT_FOUND" });
    // Another client's firm is invisible.
    expect(await errorOf(() => firmTeam(org.owner, other.org.id))).toMatchObject({ code: "NOT_FOUND" });
  });

  it("team rules: cannot change your own access, and a firm keeps at least one Owner", async () => {
    const { org } = await fresh();
    const second = await createFirm(org.owner, { name: `Second ${uid()}` });
    const team = await firmTeam(org.owner, second.id);
    const me = team.members.find((x) => x.user.id === org.owner.user.id)!;
    expect(await errorOf(() => updateFirmMember(org.owner, second.id, me.id, { status: "DISABLED" }))).toMatchObject({ code: "INVALID_STATE" });
    // Make someone else a second Owner, then the last-owner guard applies to whoever remains.
    const viewer = await addMember(org.id, "Viewer");
    const ownerRole = team.roles.find((r) => r.name === "Owner")!;
    const viewerRole = team.roles.find((r) => r.name === "Viewer")!;
    await addFirmMember(org.owner, second.id, { userId: viewer.userId, roleId: ownerRole.id });
    const added = (await firmTeam(org.owner, second.id)).members.find((x) => x.user.id === viewer.userId)!;
    expect(await errorOf(() => updateFirmMember(org.owner, second.id, added.id, { roleId: viewerRole.id }))).toBeNull(); // another Owner (me) remains
    await updateFirmMember(org.owner, second.id, added.id, { roleId: ownerRole.id });
    expect(await errorOf(() => updateFirmMember(org.owner, second.id, added.id, { status: "DISABLED" }))).toBeNull();
  });

  it("renaming a firm works for the client admin only", async () => {
    const { org } = await fresh();
    const second = await createFirm(org.owner, { name: `Second ${uid()}` });
    await renameFirm(org.owner, second.id, { name: "Renamed Firm" });
    expect((await db.organization.findUniqueOrThrow({ where: { id: second.id } })).name).toBe("Renamed Firm");
    const viewer = await addMember(org.id, "Viewer");
    expect(await errorOf(() => renameFirm(viewer.ctx, second.id, { name: "Hack" }))).toMatchObject({ code: "FORBIDDEN" });
  });
});

describe("firms: Super Admin", () => {
  it("adds a firm to an existing client and respects the cap; can lower the limit but not below what exists", async () => {
    const { org, admin } = await fresh();
    const clientId = org.owner.clientId;
    const add = (n: string) => createOrg(admin, { name: `${n} ${uid()}`, clientId, owner: { name: "Boss", email: `boss-${uid()}@test.local` } } as never);
    const f2 = await add("F2");
    expect((await db.organization.findUniqueOrThrow({ where: { id: f2.id } })).isPrimary).toBe(false);
    expect((await db.organization.findUniqueOrThrow({ where: { id: f2.id } })).clientId).toBe(clientId);
    await add("F3");
    expect(await errorOf(() => add("F4"))).toMatchObject({ code: "INVALID_STATE" });
    expect(await errorOf(() => updateClient(admin, clientId, { maxFirms: 2 }))).toMatchObject({ code: "INVALID_STATE" });
    await updateClient(admin, clientId, { name: "Renamed Client" });
    expect((await db.client.findUniqueOrThrow({ where: { id: clientId } })).name).toBe("Renamed Client");
  });

  it("a client's limit can be set lower, and the owner then cannot exceed it", async () => {
    const { org, admin } = await fresh();
    await updateClient(admin, org.owner.clientId, { maxFirms: 1 });
    expect(await errorOf(() => createFirm(org.owner, { name: `Too many ${uid()}` }))).toMatchObject({ code: "INVALID_STATE" });
    expect(await errorOf(() => updateClient(admin, org.owner.clientId, { maxFirms: 5 } as never))).not.toBeNull();
  });

  it("attaching to a client that does not exist is refused", async () => {
    const admin = await newAdmin();
    expect(await errorOf(() => createOrg(admin, { name: `Orphan ${uid()}`, clientId: "nope", owner: { name: "B", email: `b-${uid()}@test.local` } } as never))).toMatchObject({ code: "NOT_FOUND" });
  });
});
