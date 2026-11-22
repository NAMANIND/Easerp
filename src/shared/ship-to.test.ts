import { describe, expect, it } from "vitest";
import { shipToForm, shipToPayload, shipToProblem } from "./ship-to";

describe("ship-to", () => {
  it("no snapshot means same as buyer and sends null", () => {
    const f = shipToForm(null);
    expect(f.same).toBe(true);
    expect(shipToPayload(f)).toBeNull();
  });
  it("a saved snapshot opens as a different address", () => {
    const f = shipToForm({ name: "Site office", address: "Pune", gstin: null, stateCode: "27" });
    expect(f.same).toBe(false);
    expect(shipToPayload(f)).toEqual({ name: "Site office", address: "Pune", gstin: null, stateCode: "27" });
  });
  it("fills the state from a valid GSTIN", () => {
    const p = shipToPayload({ same: false, name: " Depot ", address: "", gstin: "27aapfu0939f1zv", stateCode: "" });
    expect(p).toMatchObject({ name: "Depot", gstin: "27AAPFU0939F1ZV", stateCode: "27", address: null });
  });
  it("rejects a bad GSTIN, a missing name and an unknown state", () => {
    expect(shipToProblem({ name: "X", gstin: "27AAPFU0939F1ZZ" })).toMatch(/GSTIN/);
    expect(shipToProblem({ name: " " })).toMatch(/name/);
    expect(shipToProblem({ name: "X", stateCode: "99" })).toMatch(/state/);
    expect(shipToProblem(null)).toBeNull();
    expect(shipToProblem({ name: "Depot", gstin: "27AAPFU0939F1ZV", stateCode: "27" })).toBeNull();
  });
});
