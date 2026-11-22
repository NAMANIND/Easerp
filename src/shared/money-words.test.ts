import { describe, expect, it } from "vitest";
import { amountInWords } from "./money-words";

describe("amountInWords", () => {
  it("handles rupees only", () => {
    expect(amountInWords(0n)).toBe("Rupees Zero Only");
    expect(amountInWords(10000n)).toBe("Rupees One Hundred Only");
    expect(amountInWords(12345600n)).toBe("Rupees One Lakh Twenty Three Thousand Four Hundred Fifty Six Only");
  });
  it("handles paise and crore", () => {
    expect(amountInWords(12345n)).toBe("Rupees One Hundred Twenty Three and Forty Five Paise Only");
    expect(amountInWords(50n)).toBe("Fifty Paise Only");
    expect(amountInWords(1_00_00_000_00n)).toBe("Rupees One Crore Only");
  });
});
