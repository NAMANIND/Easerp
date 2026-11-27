import { describe, expect, it } from "vitest";
import { POST as changeRoute } from "@/app/api/admin/me/password/route";
import { adminLogin } from "@/server/modules/auth/service";
import { call, newAdmin, PASSWORD, uid } from "./kit";

const NEW = "A-Brand-New-Passw0rd!";

describe("Super Admin changes their own password", () => {
  it("rejects a wrong current password and a same password", async () => {
    const admin = await newAdmin();
    const wrong = await call(changeRoute, { method: "POST", body: { currentPassword: "nope-nope-nope", newPassword: NEW } });
    expect(wrong.status).toBe(400);
    const same = await call(changeRoute, { method: "POST", body: { currentPassword: PASSWORD, newPassword: PASSWORD } });
    expect(same.status).toBe(400);
    await adminLogin(admin.user.email!, PASSWORD, undefined, { ip: `ip-${uid()}` }); // still the old one
  });

  it("changes it: the new password signs in, the old one no longer does", async () => {
    const admin = await newAdmin();
    const r = await call(changeRoute, { method: "POST", body: { currentPassword: PASSWORD, newPassword: NEW } });
    expect(r.status).toBe(200);
    await adminLogin(admin.user.email!, NEW, undefined, { ip: `ip-${uid()}` });
    await expect(adminLogin(admin.user.email!, PASSWORD, undefined, { ip: `ip-${uid()}` })).rejects.toBeTruthy();
  });
});
