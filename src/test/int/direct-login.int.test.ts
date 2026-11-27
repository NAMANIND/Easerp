import { describe, expect, it } from "vitest";
import { POST as inviteRoute } from "@/app/api/v1/invites/route";
import { db } from "@/server/db/client";
import { tenantLogin } from "@/server/modules/auth/service";
import { createOrg } from "@/server/modules/orgs/service";
import { addMember, call, clearCookies, newAdmin, newOrg, signInAs, uid } from "./kit";

const ip = () => ({ ip: `ip-${uid()}` });

describe("create a login directly instead of sending a link", () => {
  it("Super Admin: owner with a password signs in at once, and no invite is made", async () => {
    const admin = await newAdmin();
    const email = `own-${uid()}@direct.test`;
    const r = await createOrg(admin, { name: `Direct ${uid()}`, owner: { name: "Dee", email, password: "Direct-Passw0rd!" } } as never);
    expect(r.ownerInvite).toBeNull();
    expect(await db.invite.count({ where: { orgId: r.id } })).toBe(0);
    clearCookies();
    const out = await tenantLogin(email, "Direct-Passw0rd!", ip());
    expect(out.activeOrgId).toBe(r.id);
    const m = await db.membership.findFirstOrThrow({ where: { orgId: r.id }, include: { role: true } });
    expect(m.role.name).toBe("Owner");
  });

  it("Super Admin: without a password it still makes an invite link", async () => {
    const admin = await newAdmin();
    const r = await createOrg(admin, { name: `Link ${uid()}`, owner: { name: "Lee", email: `lee-${uid()}@direct.test` } } as never);
    expect(r.ownerInvite?.url).toContain("/accept-invite?token=");
    expect(await db.invite.count({ where: { orgId: r.id } })).toBe(1);
  });

  it("Team: the owner creates a clerk login, who signs in with the role set, and a repeat is refused", async () => {
    const org = await newOrg(await newAdmin());
    await signInAs(org.ownerEmail);
    const role = await db.role.findFirstOrThrow({ where: { orgId: org.id, name: "Billing clerk" } });
    const email = `clerk-${uid()}@direct.test`;
    const body = { email, roleId: role.id, name: "Clara", password: "Clerk-Passw0rd!" };
    const r = await call(inviteRoute, { method: "POST", body });
    expect(r.status).toBe(201);
    expect((r.json.data as { created: boolean }).created).toBe(true);
    expect(await db.invite.count({ where: { orgId: org.id, email } })).toBe(0);
    clearCookies();
    await tenantLogin(email, "Clerk-Passw0rd!", ip());
    await signInAs(org.ownerEmail);
    const again = await call(inviteRoute, { method: "POST", body });
    expect(again.status).toBe(409);
  });

  it("Team: a password needs a name, and only people who manage users can do it", async () => {
    const org = await newOrg(await newAdmin());
    const clerk = await addMember(org.id, "Billing clerk");
    await signInAs(org.ownerEmail);
    const role = await db.role.findFirstOrThrow({ where: { orgId: org.id, name: "Viewer" } });
    const noName = await call(inviteRoute, { method: "POST", body: { email: `x-${uid()}@direct.test`, roleId: role.id, password: "Some-Passw0rd!" } });
    expect(noName.status).toBe(400);
    await signInAs(clerk.email);
    const denied = await call(inviteRoute, { method: "POST", body: { email: `y-${uid()}@direct.test`, roleId: role.id, name: "Y", password: "Some-Passw0rd!" } });
    expect(denied.status).toBe(403);
  });
});
