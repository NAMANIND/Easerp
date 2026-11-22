import { toPaise } from "@/shared/money";

/** Where an expense is paid from. auto = oldest funds first, none = general funds, pick = chosen split. */
export type FundChoice = { mode: "auto" } | { mode: "none" } | { mode: "pick"; amounts: Record<string, string> };

/**
 * A fund can be preselected before an amount exists (an empty amount). Once an amount is typed, a lone empty
 * pick takes as much as it can: the whole amount, or what the fund has left. Everything else is left untouched.
 */
export function resolveFundChoice(choice: FundChoice, amount: string, remainingByFund: Record<string, bigint>): FundChoice {
  if (choice.mode !== "pick") return choice;
  const ids = Object.keys(choice.amounts);
  if (ids.length !== 1) return choice;
  const id = ids[0]!;
  if (choice.amounts[id] !== "") return choice;
  if (!amount || Number(amount) <= 0) return choice;
  const want = toPaise(amount);
  const left = remainingByFund[id] ?? want;
  const take = want < left ? want : left;
  return { mode: "pick", amounts: { [id]: (Number(take) / 100).toString() } };
}
