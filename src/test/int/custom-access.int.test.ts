import { describe, expect, it } from "vitest";
import { db } from "@/server/db/client";
import { updateMember } from "@/server/modules/core/service";
import { updateMemberBody } from "@/server/modules/core/schemas";
import { PERMISSIONS } from "@/server/permissions";
import { addMember, errorOf, newAdmin, newOrg, parse, signInAs } from "./kit";

const member = (orgId: string, userId: string) => db.membership.findFirstOrThrow({ where: { orgId, userId }, include: { role: true } });
const set = async (orgEmail: string, orgId: string, userId: string, body: object) =>
  updateMember(await signInAs(orgEmail), (await member(orgId, userId)).id, parse(updateMemberBody, body));

describe("custom access: the role is a template, one person can differ", () => {
  it("adds and removes permissions for one person only, leaving the role and others alone", async () => {
    const org = await newOrg(await newAdmin());
    const a = await addMember(org.id, "Accountant");
    const b = await addMember(org.id, "Accountant");
    const base = (await signInAs(a.email)).permissions;
    expect(base.has("settings:edit")).toBe(false);
    expect(base.has("billing:void")).toBe(true);

    // add settings:edit, remove billing:void
    const custom = [...base].filter((p) => p !== "billing:void").concat("settings:edit");
    await set(org.ownerEmail, org.id, a.userId, { customAccess: true, customPermissions: custom });

    const ctxA = await signInAs(a.email);
    expect(ctxA.can("settings:edit")).toBe(true);
    expect(ctxA.can("billing:void")).toBe(false);
    const ctxB = await signInAs(b.email);
    expect(ctxB.can("settings:edit")).toBe(false);
    expect(ctxB.can("billing:void")).toBe(true);
    const role = await db.role.findFirstOrThrow({ where: { orgId: org.id, name: "Accountant" } });
    expect(role.permissions).toContain("billing:void");
    expect(role.permissions).not.toContain("settings:edit");
  });

  it("going back to the template, or changing role, drops the custom set", async () => {
    const org = await newOrg(await newAdmin());
    const a = await addMember(org.id, "Accountant");
    await set(org.ownerEmail, org.id, a.userId, { customAccess: true, customPermissions: ["billing:view"] });
    expect((await signInAs(a.email)).can("payroll:view")).toBe(false);
    await set(org.ownerEmail, org.id, a.userId, { customAccess: false });
    expect((await signInAs(a.email)).can("payroll:view")).toBe(true);

    await set(org.ownerEmail, org.id, a.userId, { customAccess: true, customPermissions: ["billing:view"] });
    const viewer = await db.role.findFirstOrThrow({ where: { orgId: org.id, name: "Viewer" } });
    await set(org.ownerEmail, org.id, a.userId, { roleId: viewer.id });
    const row = await member(org.id, a.userId);
    expect([row.customAccess, row.customPermissions]).toEqual([false, []]);
  });

  it("nobody can give access they lack, change their own, or save an empty set", async () => {
    const org = await newOrg(await newAdmin());
    const acc = await addMember(org.id, "Accountant");
    const other = await addMember(org.id, "Viewer");
    const accCtx = await signInAs(acc.email);
    const viewerRow = await member(org.id, other.userId);
    expect((await errorOf(() => updateMember(accCtx, viewerRow.id, parse(updateMemberBody, { customAccess: true, customPermissions: ["billing:view", "settings:edit"] }))))?.code).toBe("FORBIDDEN");
    const ownRow = await member(org.id, acc.userId);
    expect((await errorOf(() => updateMember(accCtx, ownRow.id, parse(updateMemberBody, { customAccess: true, customPermissions: ["billing:view"] }))))?.code).toBe("INVALID_STATE");
    expect((await errorOf(() => set(org.ownerEmail, org.id, other.userId, { customAccess: true, customPermissions: [] })))?.code).toBe("VALIDATION");
    expect(PERMISSIONS.length).toBeGreaterThan(0);
  });
});
