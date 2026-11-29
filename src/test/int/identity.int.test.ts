import { describe, expect, it } from "vitest";
import { db } from "@/server/db/client";
import { acceptInvite, inviteInfo, tenantLogin } from "@/server/modules/auth/service";
import { createInviteBody } from "@/server/modules/core/schemas";
import { createInvite, listMembers, resetMemberPassword, revokeInvite, updateMember } from "@/server/modules/core/service";
import { resetOrgUserPassword } from "@/server/modules/orgs/service";
import { PASSWORD, addMember, clearCookies, errorOf, newAdmin, newOrg, parse, uid } from "./kit";

const ip = () => ({ ip: `ip-${uid()}` });
const roleId = async (orgId: string, name: string) => (await db.role.findFirstOrThrow({ where: { orgId, name } })).id;

describe("one identity across businesses", () => {
  it("the same email or phone cannot be invited twice, and Delete lets you start over", async () => {
    const org = await newOrg(await newAdmin());
    const rid = await roleId(org.id, "Viewer");
    const email = `dup-${uid()}@test.local`;
    const first = await createInvite(org.owner, parse(createInviteBody, { email, roleId: rid }));
    expect((await errorOf(() => createInvite(org.owner, parse(createInviteBody, { email: email.toUpperCase(), roleId: rid }))))?.code).toBe("CONFLICT");

    const phone = `98${Math.floor(10000000 + Math.random() * 89999999)}`;
    await createInvite(org.owner, parse(createInviteBody, { phone, roleId: rid }));
    const spaced = `${phone.slice(0, 5)} ${phone.slice(5)}`;
    expect((await errorOf(() => createInvite(org.owner, parse(createInviteBody, { phone: spaced, roleId: rid }))))?.code).toBe("CONFLICT");

    const row = await db.invite.findFirstOrThrow({ where: { orgId: org.id, email } });
    await revokeInvite(org.owner, row.id);
    expect((await errorOf(() => acceptInvite({ token: first.token!, name: "X", password: PASSWORD }, ip())))?.code).toBe("NOT_FOUND");
    await expect(createInvite(org.owner, parse(createInviteBody, { email, roleId: rid }))).resolves.toBeTruthy();
  });

  it("someone already on the team cannot be invited again", async () => {
    const org = await newOrg(await newAdmin());
    const member = await addMember(org.id, "Viewer");
    clearCookies();
    const rid = await roleId(org.id, "Viewer");
    const again = await errorOf(() => createInvite(org.owner, parse(createInviteBody, { email: member.email, roleId: rid })));
    expect(again?.code).toBe("CONFLICT");
  });

  it("an invite to a person who already has a login needs their existing password, then adds the business", async () => {
    const admin = await newAdmin();
    const a = await newOrg(admin);
    const b = await newOrg(admin);
    const person = await addMember(b.id, "Viewer"); // already has a login, in business B
    clearCookies();
    const invite = await createInvite(a.owner, parse(createInviteBody, { email: person.email, roleId: await roleId(a.id, "Accountant") }));
    const info = await inviteInfo(invite.token!, ip());
    expect(info).toMatchObject({ business: a.name, existingAccount: true });

    // The link alone is not enough: a wrong password is refused and nothing is joined.
    const wrong = await errorOf(() => acceptInvite({ token: invite.token!, password: "Not-The-Password-1" }, ip()));
    expect(wrong?.code).toBe("VALIDATION");
    expect(await db.membership.count({ where: { orgId: a.id, userId: person.userId } })).toBe(0);

    await acceptInvite({ token: invite.token!, password: PASSWORD }, ip());
    expect(await db.membership.count({ where: { userId: person.userId } })).toBe(2);
    clearCookies();
    const out = await tenantLogin(person.email, PASSWORD, ip());
    expect(out.orgs.map((o) => o.id).sort()).toEqual([a.id, b.id].sort());
  });

  it("a brand new person still creates an account with a name and password", async () => {
    const org = await newOrg(await newAdmin());
    const email = `new-${uid()}@test.local`;
    const invite = await createInvite(org.owner, parse(createInviteBody, { email, roleId: await roleId(org.id, "Viewer") }));
    expect((await inviteInfo(invite.token!, ip())).existingAccount).toBe(false);
    expect((await errorOf(() => acceptInvite({ token: invite.token!, password: PASSWORD }, ip())))?.code).toBe("VALIDATION"); // no name
    await acceptInvite({ token: invite.token!, name: "Newcomer", password: PASSWORD }, ip());
    expect((await db.user.findUniqueOrThrow({ where: { email } })).name).toBe("Newcomer");
  });
});

describe("forgot password: set a new one for someone", () => {
  it("an owner resets a team member who is in no other business, and signs them out", async () => {
    const org = await newOrg(await newAdmin());
    const member = await addMember(org.id, "Viewer");
    clearCookies();
    expect(await db.session.count({ where: { userId: member.userId } })).toBeGreaterThan(0);
    const m = await db.membership.findFirstOrThrow({ where: { orgId: org.id, userId: member.userId } });
    await resetMemberPassword(org.owner, m.id, "Brand-New-Passw0rd!");
    expect(await db.session.count({ where: { userId: member.userId } })).toBe(0);
    expect((await errorOf(() => tenantLogin(member.email, PASSWORD, ip())))?.status).toBe(401);
    await expect(tenantLogin(member.email, "Brand-New-Passw0rd!", ip())).resolves.toBeTruthy();
  });

  it("an owner cannot reset someone who also belongs to another business", async () => {
    const admin = await newAdmin();
    const a = await newOrg(admin);
    const b = await newOrg(admin);
    const shared = await addMember(b.id, "Viewer");
    clearCookies();
    await db.membership.create({ data: { orgId: a.id, userId: shared.userId, roleId: await roleId(a.id, "Viewer"), status: "ACTIVE" } });
    const m = await db.membership.findFirstOrThrow({ where: { orgId: a.id, userId: shared.userId } });
    expect((await errorOf(() => resetMemberPassword(a.owner, m.id, "Brand-New-Passw0rd!")))?.code).toBe("FORBIDDEN");
    // Easerp support can.
    await resetOrgUserPassword(admin, a.id, shared.userId, "Support-Set-Passw0rd!");
    await expect(tenantLogin(shared.email, "Support-Set-Passw0rd!", ip())).resolves.toBeTruthy();
  });

  it("you cannot reset your own, and a role without team management cannot reset anyone", async () => {
    const org = await newOrg(await newAdmin());
    const mine = await db.membership.findFirstOrThrow({ where: { orgId: org.id, userId: org.owner.user.id } });
    expect((await errorOf(() => resetMemberPassword(org.owner, mine.id, "Brand-New-Passw0rd!")))?.code).toBe("INVALID_STATE");
    const viewer = await addMember(org.id, "Viewer");
    expect(viewer.ctx.can("users:manage")).toBe(false);
  });
});

describe("one login, one password: no password is set for someone who already has a login", () => {
  it("creating a login for an existing email makes an invite link instead, and changes nothing", async () => {
    const admin = await newAdmin();
    const a = await newOrg(admin);
    const b = await newOrg(admin);
    const person = await addMember(b.id, "Viewer");
    clearCookies();
    const before = await db.user.findUniqueOrThrow({ where: { id: person.userId } });
    const r = await createInvite(a.owner, parse(createInviteBody, { email: person.email, roleId: await roleId(a.id, "Accountant"), name: "Someone Else", password: "Owner-Typed-Passw0rd!" }));
    expect(r).toMatchObject({ created: false, existing: true });
    expect(r.url).toContain("/accept-invite");
    const after = await db.user.findUniqueOrThrow({ where: { id: person.userId } });
    expect(after.passwordHash).toBe(before.passwordHash); // the typed password was not used
    expect(after.name).toBe(before.name); // nor the typed name
    expect(await db.membership.count({ where: { orgId: a.id, userId: person.userId } })).toBe(0); // not added until they accept
    await expect(tenantLogin(person.email, PASSWORD, ip())).resolves.toBeTruthy();
  });

  it("Super Admin creating a business for an owner who already has a login gets an invite link", async () => {
    const admin = await newAdmin();
    const b = await newOrg(admin);
    const person = await addMember(b.id, "Viewer");
    clearCookies();
    const { createOrg } = await import("@/server/modules/orgs/service");
    const created = await createOrg(admin, { name: `Second ${uid()}`, owner: { name: "Nobody", email: person.email, password: "Admin-Typed-Passw0rd!" } } as never);
    expect(created.ownerLogin).toBeNull();
    expect(created.ownerInvite).toMatchObject({ existing: true });
    expect(await db.membership.count({ where: { orgId: created.id } })).toBe(0);
    await acceptInvite({ token: created.ownerInvite!.token, password: PASSWORD }, ip());
    expect(await db.membership.count({ where: { orgId: created.id, userId: person.userId } })).toBe(1);
  });
});

describe("team screen details", () => {
  it("flags people who also belong to another business, so the reset button can be hidden", async () => {
    const admin = await newAdmin();
    const a = await newOrg(admin);
    const b = await newOrg(admin);
    const shared = await addMember(b.id, "Viewer");
    clearCookies();
    await db.membership.create({ data: { orgId: a.id, userId: shared.userId, roleId: await roleId(a.id, "Viewer"), status: "ACTIVE" } });
    const { members } = await listMembers(a.owner);
    expect(members.find((m) => m.userId === shared.userId)?.inOtherBusiness).toBe(true);
    expect(members.find((m) => m.userId === a.owner.user.id)?.inOtherBusiness).toBe(false);
  });

  it("the Owner role cannot be handed out from the team screen, but other role changes work", async () => {
    const org = await newOrg(await newAdmin());
    const member = await addMember(org.id, "Viewer");
    clearCookies();
    const m = await db.membership.findFirstOrThrow({ where: { orgId: org.id, userId: member.userId } });
    const ownerRole = await roleId(org.id, "Owner");
    expect((await errorOf(() => updateMember(org.owner, m.id, { roleId: ownerRole } as never)))?.code).toBe("INVALID_STATE");
    await expect(updateMember(org.owner, m.id, { roleId: await roleId(org.id, "Accountant") } as never)).resolves.toBeTruthy();
  });
});
