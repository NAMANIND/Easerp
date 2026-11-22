import { beforeAll, describe, expect, it } from "vitest";
import { GET as adminMeRoute } from "@/app/api/admin/me/route";
import { GET as meRoute } from "@/app/api/v1/me/route";
import { POST as changePasswordRoute } from "@/app/api/v1/auth/change-password/route";
import { POST as signOutOthersRoute } from "@/app/api/v1/auth/sign-out-others/route";
import { jar } from "./cookies";
import { db } from "@/server/db/client";
import { loadAdminCtx, loadTenantCtx } from "@/server/auth/context";
import { hashPassword } from "@/server/auth/password";
import { acceptInvite, adminLogin, tenantLogin } from "@/server/modules/auth/service";
import { startImpersonation, endImpersonation } from "@/server/modules/orgs/service";
import { PASSWORD, addMember, call, clearCookies, errorOf, newAdmin, newOrg, signInAs, uid, type TestOrg } from "./kit";

let org: TestOrg;
beforeAll(async () => { org = await newOrg(await newAdmin()); });

const code = (r: { json: { error?: { code: string } } }) => r.json.error?.code;
const ip = () => `ip-${uid()}`;

describe("sessions", () => {
  it("an expired session is rejected", async () => {
    const m = await addMember(org.id, "Viewer");
    expect((await call(meRoute)).status).toBe(200);
    await db.session.updateMany({ where: { userId: m.userId }, data: { expiresAt: new Date(Date.now() - 1000) } });
    const r = await call(meRoute);
    expect(r.status).toBe(401);
    expect(code(r)).toBe("UNAUTHENTICATED");
  });

  it("a deactivated user's session stops working immediately", async () => {
    const m = await addMember(org.id, "Viewer");
    expect((await call(meRoute)).status).toBe(200);
    await db.user.update({ where: { id: m.userId }, data: { active: false } });
    expect((await call(meRoute)).status).toBe(401);
  });

  it("a member whose membership is turned off loses access", async () => {
    const m = await addMember(org.id, "Viewer");
    await db.membership.updateMany({ where: { userId: m.userId }, data: { status: "DISABLED" } });
    expect((await call(meRoute)).status).toBe(403);
  });

  it("an admin session cookie cannot call tenant routes, and a tenant cookie cannot call admin routes", async () => {
    clearCookies();
    await newAdmin(); // sets ease_admin
    expect((await call(adminMeRoute)).status).toBe(200);
    expect((await call(meRoute)).status).toBe(401); // no tenant cookie

    const adminToken = jar.get("ease_admin")!;
    jar.set("ease_session", adminToken); // an ADMIN token presented as a tenant session
    expect((await call(meRoute)).status).toBe(401);

    clearCookies();
    await signInAs(org.ownerEmail); // sets ease_session
    expect((await call(meRoute)).status).toBe(200);
    expect((await call(adminMeRoute)).status).toBe(401); // no admin cookie
    jar.set("ease_admin", jar.get("ease_session")!); // a TENANT token presented as an admin session
    const r = await call(adminMeRoute);
    expect(r.status).toBe(401);
  });

  it("a normal client user is not a platform admin even with a valid session", async () => {
    clearCookies();
    const m = await addMember(org.id, "Accountant");
    await adminLogin(m.email, PASSWORD, undefined, { ip: ip() }).then(() => null, () => null);
    expect(jar.has("ease_admin")).toBe(false);
    expect((await call(adminMeRoute)).status).toBe(401);
  });

  it("a suspended user account cannot sign in", async () => {
    const m = await addMember(org.id, "Viewer");
    await db.user.update({ where: { id: m.userId }, data: { active: false } });
    expect(await errorOf(() => tenantLogin(m.email, PASSWORD, { ip: ip() }))).toMatchObject({ code: "UNAUTHENTICATED" });
  });
});

describe("login rate limiting (5 failures per identifier + IP per 15 minutes)", () => {
  it("blocks the 6th attempt even with the right password, then lets a different IP through", async () => {
    const m = await addMember(org.id, "Viewer");
    const myIp = ip();
    for (let i = 0; i < 5; i++) expect(await errorOf(() => tenantLogin(m.email, "wrong-password", { ip: myIp }))).toMatchObject({ code: "UNAUTHENTICATED" });
    const blocked = await errorOf(() => tenantLogin(m.email, PASSWORD, { ip: myIp }));
    expect(blocked).toMatchObject({ code: "RATE_LIMITED", status: 429 });
    expect(blocked?.message).toMatch(/wait/i);
    expect(await errorOf(() => tenantLogin(m.email, PASSWORD, { ip: ip() }))).toBeNull(); // someone else on another IP is fine
  });

  it("a successful sign-in clears the failure count", async () => {
    const m = await addMember(org.id, "Viewer");
    const myIp = ip();
    for (let i = 0; i < 4; i++) await errorOf(() => tenantLogin(m.email, "nope", { ip: myIp }));
    expect(await errorOf(() => tenantLogin(m.email, PASSWORD, { ip: myIp }))).toBeNull();
    for (let i = 0; i < 4; i++) await errorOf(() => tenantLogin(m.email, "nope", { ip: myIp }));
    expect(await errorOf(() => tenantLogin(m.email, PASSWORD, { ip: myIp }))).toBeNull();
  });

  it("applies to the admin login too", async () => {
    const email = `limit-${uid()}@test.local`;
    const user = await db.user.create({ data: { name: "A", email, passwordHash: await hashPassword(PASSWORD) } });
    await db.platformAdmin.create({ data: { userId: user.id } });
    const myIp = ip();
    for (let i = 0; i < 5; i++) await errorOf(() => adminLogin(email, "wrong", undefined, { ip: myIp }));
    expect(await errorOf(() => adminLogin(email, PASSWORD, undefined, { ip: myIp }))).toMatchObject({ code: "RATE_LIMITED" });
  });

  it("applies to guessing invite tokens (per IP)", async () => {
    const myIp = ip();
    for (let i = 0; i < 5; i++) expect(await errorOf(() => acceptInvite({ token: `bad-token-${i}-${uid()}`, name: "X", password: PASSWORD }, { ip: myIp }))).toMatchObject({ code: "NOT_FOUND" });
    expect(await errorOf(() => acceptInvite({ token: `bad-token-last-${uid()}`, name: "X", password: PASSWORD }, { ip: myIp }))).toMatchObject({ code: "RATE_LIMITED" });
  });
});

describe("change password", () => {
  const change = (body: unknown) => call(changePasswordRoute, { method: "POST", body });

  it("verifies the current password, enforces the rules, signs out other devices and audits it", async () => {
    const m = await addMember(org.id, "Viewer");
    // a second device
    await tenantLogin(m.email, PASSWORD, { ip: ip() });
    const phoneToken = jar.get("ease_session")!;
    // the "laptop" session is the one we keep using
    await tenantLogin(m.email, PASSWORD, { ip: ip() });
    expect(await db.session.count({ where: { userId: m.userId } })).toBeGreaterThanOrEqual(3);

    const wrong = await change({ currentPassword: "not-my-password", newPassword: "A-New-Password-1" });
    expect(wrong.status).toBe(400);
    expect(wrong.json.error?.fields?.currentPassword).toBeTruthy();

    expect((await change({ currentPassword: PASSWORD, newPassword: "short" })).status).toBe(400);
    expect((await change({ currentPassword: PASSWORD, newPassword: PASSWORD })).status).toBe(400); // must differ

    const ok = await change({ currentPassword: PASSWORD, newPassword: "A-New-Password-1" });
    expect(ok.status).toBe(200);
    expect((ok.json.data as { signedOutElsewhere: number }).signedOutElsewhere).toBeGreaterThanOrEqual(2);

    // only this session survives
    expect(await db.session.count({ where: { userId: m.userId } })).toBe(1);
    expect((await call(meRoute)).status).toBe(200);
    jar.set("ease_session", phoneToken);
    expect((await call(meRoute)).status).toBe(401); // the other device is signed out

    // the new password works, the old one does not
    expect(await errorOf(() => tenantLogin(m.email, PASSWORD, { ip: ip() }))).toMatchObject({ code: "UNAUTHENTICATED" });
    expect(await errorOf(() => tenantLogin(m.email, "A-New-Password-1", { ip: ip() }))).toBeNull();

    const audit = await db.auditLog.findFirstOrThrow({ where: { actorUserId: m.userId, action: "auth.password_change" } });
    expect(audit.orgId).toBe(org.id);
    expect(JSON.stringify(audit.after)).not.toMatch(/A-New-Password/); // never log passwords
  });

  it("guessing the current password is rate limited", async () => {
    const m = await addMember(org.id, "Viewer");
    for (let i = 0; i < 5; i++) await change({ currentPassword: `guess-${i}`, newPassword: "A-New-Password-1" });
    const r = await change({ currentPassword: PASSWORD, newPassword: "A-New-Password-1" });
    expect(r.status).toBe(429);
    expect(code(r)).toBe("RATE_LIMITED");
    void m;
  });

  it("'sign out other devices' keeps this one", async () => {
    const m = await addMember(org.id, "Viewer");
    await tenantLogin(m.email, PASSWORD, { ip: ip() });
    await tenantLogin(m.email, PASSWORD, { ip: ip() });
    const r = await call(signOutOthersRoute, { method: "POST", body: {} });
    expect(r.status).toBe(200);
    expect(await db.session.count({ where: { userId: m.userId } })).toBe(1);
    expect((await call(meRoute)).status).toBe(200);
  });

  it("a platform admin viewing a client cannot change their own password from inside it", async () => {
    const admin = await newAdmin();
    const o = await newOrg(admin);
    clearCookies();
    await startImpersonation(admin, o.id, { reason: "support session", readOnly: false }, { ip: ip() });
    const r = await change({ currentPassword: PASSWORD, newPassword: "A-New-Password-1" });
    expect(r.status).toBe(403);
    await endImpersonation(admin);
  });

  it("requires a signed-in user", async () => {
    clearCookies();
    expect((await change({ currentPassword: PASSWORD, newPassword: "A-New-Password-1" })).status).toBe(401);
    void loadTenantCtx; void loadAdminCtx;
  });
});
