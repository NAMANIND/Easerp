import { describe, expect, it } from "vitest";
import { resolveFundChoice } from "./fund-choice";

describe("resolveFundChoice", () => {
  const pre = { mode: "pick" as const, amounts: { f1: "" } };
  it("leaves auto and none alone", () => {
    expect(resolveFundChoice({ mode: "auto" }, "100", {})).toEqual({ mode: "auto" });
    expect(resolveFundChoice({ mode: "none" }, "100", {})).toEqual({ mode: "none" });
  });
  it("keeps an empty preselection until an amount is typed", () => {
    expect(resolveFundChoice(pre, "", { f1: 500_00n })).toEqual(pre);
  });
  it("takes the whole amount when the fund has enough", () => {
    expect(resolveFundChoice(pre, "300", { f1: 500_00n })).toEqual({ mode: "pick", amounts: { f1: "300" } });
  });
  it("takes only what the fund has left when the amount is bigger", () => {
    expect(resolveFundChoice(pre, "800", { f1: 500_00n })).toEqual({ mode: "pick", amounts: { f1: "500" } });
  });
  it("does not touch an explicit amount or several funds", () => {
    const explicit = { mode: "pick" as const, amounts: { f1: "120" } };
    expect(resolveFundChoice(explicit, "300", { f1: 500_00n })).toBe(explicit);
    const two = { mode: "pick" as const, amounts: { f1: "", f2: "" } };
    expect(resolveFundChoice(two, "300", {})).toBe(two);
  });
});
