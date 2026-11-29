import { describe, expect, it } from "vitest";
import { db } from "@/server/db/client";
import { loadTenantCtx } from "@/server/auth/context";
import { updateMember } from "@/server/modules/core/service";
import { updateMemberBody } from "@/server/modules/core/schemas";
import { addMember, clearCookies, errorOf, newAdmin, newOrg, parse, signInAs } from "./kit";

/** The sign-in lookups are cached for a minute. These prove a change still bites on the very next request. */
describe("sign-in cache never outlives a change", () => {
  it("a role change shows up on the next request", async () => {
    const org = await newOrg(await newAdmin());
    const viewer = await addMember(org.id, "Viewer");
    expect((await loadTenantCtx()).can("billing:bill")).toBe(false); // warm the cache
    const m = await db.membership.findFirstOrThrow({ where: { orgId: org.id, userId: viewer.userId } });
    const clerk = await db.role.findFirstOrThrow({ where: { orgId: org.id, name: "Billing clerk" } });
    await signInAs(org.ownerEmail);
    await updateMember(await loadTenantCtx(), m.id, parse(updateMemberBody, { roleId: clerk.id }));
    await signInAs(viewer.email);
    expect((await loadTenantCtx()).can("billing:bill")).toBe(true);
  });

  it("disabling a member signs them out at once, even right after a cached request", async () => {
    const org = await newOrg(await newAdmin());
    const sup = await addMember(org.id, "Supervisor");
    await loadTenantCtx(); // cached
    const m = await db.membership.findFirstOrThrow({ where: { orgId: org.id, userId: sup.userId } });
    await signInAs(org.ownerEmail);
    await updateMember(await loadTenantCtx(), m.id, parse(updateMemberBody, { status: "DISABLED" }));
    await signInAs(org.ownerEmail); // owner's cookie is current; now replay the disabled user's session
    await db.session.updateMany({ where: { userId: sup.userId }, data: {} });
    clearCookies();
    expect((await errorOf(() => signInAs(sup.email)))?.code).toBeTruthy();
  });
});
