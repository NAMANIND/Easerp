import { describe, expect, it } from "vitest";
import { accountAmounts, legsFromAccounts, legsFromPicks, uncoveredByFunds, type FundRow } from "./legs";

const tp = (v: string) => BigInt(Math.round(Number(v) * 100));
const funds: FundRow[] = [
  { txnId: "f1", accountId: "cash", remaining: 9_000_000n, date: 1 },
  { txnId: "f2", accountId: "bank", remaining: 1_000_000n, date: 2 },
];

describe("legsFromPicks (manual: the funds decide the accounts)", () => {
  it("the HP case: cash fund + bank fund + an untraced part paid from cash", () => {
    const { legs, rest } = legsFromPicks(12_000_000n, { f1: 9_000_000n, f2: 1_000_000n }, funds, "cash");
    expect(rest).toBe(2_000_000n);
    expect(legs).toEqual([
      { accountId: "cash", amount: 11_000_000n, funds: [{ fundTxnId: "f1", amount: 9_000_000n }] },
      { accountId: "bank", amount: 1_000_000n, funds: [{ fundTxnId: "f2", amount: 1_000_000n }] },
    ]);
  });
  it("fully covered picks need no rest leg", () => {
    const { legs, rest } = legsFromPicks(10_000_000n, { f1: 9_000_000n, f2: 1_000_000n }, funds, "cash");
    expect(rest).toBe(0n);
    expect(legs.map((l) => [l.accountId, l.amount])).toEqual([["cash", 9_000_000n], ["bank", 1_000_000n]]);
  });
  it("a rest paid from an account with no picked fund becomes its own untraced leg", () => {
    const { legs } = legsFromPicks(1_500_000n, { f2: 1_000_000n }, funds, "cash");
    expect(legs).toEqual([
      { accountId: "bank", amount: 1_000_000n, funds: [{ fundTxnId: "f2", amount: 1_000_000n }] },
      { accountId: "cash", amount: 500_000n, funds: "none" },
    ]);
  });
});

describe("account amounts (auto / general)", () => {
  it("one account pays everything", () => expect(accountAmounts(500n, { cash: "" }, tp)).toEqual({ amounts: { cash: 500n }, left: 0n }));
  it("several accounts: typed amounts, and what is still to assign", () => {
    expect(accountAmounts(10_000n, { cash: "60", bank: "30" }, tp)).toEqual({ amounts: { cash: 6_000n, bank: 3_000n }, left: 1_000n });
  });
  it("legs skip zero amounts", () => expect(legsFromAccounts({ cash: 5n, bank: 0n }, "auto")).toEqual([{ accountId: "cash", amount: 5n, funds: "auto" }]));
});

it("uncoveredByFunds only counts funds in that account", () => {
  expect(uncoveredByFunds({ accountId: "bank", amount: 3_000_000n }, funds)).toBe(2_000_000n);
  expect(uncoveredByFunds({ accountId: "cash", amount: 3_000_000n }, funds)).toBe(0n);
});
