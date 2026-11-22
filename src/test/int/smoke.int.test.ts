import { describe, expect, it } from "vitest";
import { db } from "@/server/db/client";
import { newAdmin, newOrg } from "./kit";

describe("integration test infrastructure", () => {
  it("talks to the easerp_test database and can create an org the real way", async () => {
    const rows = await db.$queryRaw<{ current_database: string }[]>`SELECT current_database()`;
    expect(rows[0]?.current_database).toBe("easerp_test");
    const admin = await newAdmin();
    const org = await newOrg(admin);
    expect(org.owner.orgId).toBe(org.id);
    expect(org.owner.can("settings:edit")).toBe(true);
  });
});
