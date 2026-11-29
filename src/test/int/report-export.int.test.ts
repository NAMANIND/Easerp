import { describe, expect, it } from "vitest";
import { GET } from "@/app/api/v1/reports/export/route";
import { addMember, call, newAdmin, newOrg } from "./kit";

const url = (type: string, format: string) => `/api/v1/reports/export?type=${type}&format=${format}`;

describe("report export (PDF and CSV)", () => {
  it("Owner gets a real PDF and a CSV for each report", async () => {
    const org = await newOrg(await newAdmin());
    for (const type of ["billing", "money", "payroll"]) {
      const pdf = await call(GET, { url: url(type, "pdf") });
      expect(pdf.status, type).toBe(200);
      expect(pdf.headers.get("content-type")).toBe("application/pdf");
      expect(pdf.text.startsWith("%PDF")).toBe(true);
      const csv = await call(GET, { url: url(type, "csv") });
      expect(csv.status).toBe(200);
      expect(csv.headers.get("content-disposition")).toContain(`${type}-report-`);
      expect(csv.text).toContain(org.name);
    }
  });

  it("a role without the module's view permission is refused", async () => {
    const org = await newOrg(await newAdmin());
    const clerk = await addMember(org.id, "Billing clerk");
    expect(clerk.ctx.can("payroll:view")).toBe(false);
    expect((await call(GET, { url: url("payroll", "pdf") })).status).toBe(403);
    expect((await call(GET, { url: url("billing", "csv") })).status).toBe(200);
  });

  it("rejects an unknown report or a bad date", async () => {
    await newOrg(await newAdmin());
    expect((await call(GET, { url: url("secrets", "pdf") })).status).toBe(400);
    expect((await call(GET, { url: `${url("billing", "pdf")}&from=2026-13-45` })).status).toBe(400);
    expect((await call(GET, { url: `${url("billing", "pdf")}&from=2026-12-01&to=2026-01-01` })).status).toBe(400);
  });
});
