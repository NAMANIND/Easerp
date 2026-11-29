import { describe, expect, it } from "vitest";
import { matchQuickLinks } from "./quick-links";

const all = () => true;
const yes = () => true;

describe("matchQuickLinks", () => {
  it("finds a screen by its name or a related word, instantly", () => {
    expect(matchQuickLinks("new bill", all, yes)[0]?.href).toBe("/billing/bills/new");
    expect(matchQuickLinks("invoice", all, yes).map((l) => l.href)).toContain("/billing/bills");
    expect(matchQuickLinks("gst", all, yes).map((l) => l.href)).toContain("/settings/items");
  });
  it("finds the bill settings by what is in them, such as signature, logo or UPI QR", () => {
    for (const word of ["signature", "sign", "logo", "upi", "qr", "template", "colour", "terms", "stamp"]) {
      expect(matchQuickLinks(word, all, yes, 10).map((l) => l.href), word).toContain("/settings/billing");
    }
  });
  it("one letter already narrows the list", () => {
    expect(matchQuickLinks("t", all, yes, 50).every((l) => `${l.label} ${l.words}`.toLowerCase().includes("t"))).toBe(true);
  });
  it("never offers a screen the role cannot open or a module that is off", () => {
    const viewer = (p: string) => ["billing:view", "money:view"].includes(p);
    const hrefs = matchQuickLinks("team", viewer, yes, 50).map((l) => l.href);
    expect(hrefs).not.toContain("/settings/team");
    expect(matchQuickLinks("worker", all, (m) => m !== "PAYROLL", 50)).toHaveLength(0);
  });
  it("with nothing typed it offers a short starter list", () => {
    expect(matchQuickLinks("", all, yes, 8)).toHaveLength(8);
  });
});
