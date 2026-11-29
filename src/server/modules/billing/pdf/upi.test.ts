import { describe, expect, it } from "vitest";
import { upiAmount, upiPayUrl } from "./upi";

describe("upiPayUrl", () => {
  it("builds the standard pay link with the amount in rupees", () => {
    expect(upiPayUrl({ vpa: "shop@okhdfcbank", name: "Raj Stone Crusher", paise: 31790500n, note: "Bill RAJ/26-27/33" }))
      .toBe("upi://pay?pa=shop@okhdfcbank&pn=Raj%20Stone%20Crusher&am=317905.00&cu=INR&tn=Bill%20RAJ%2F26-27%2F33");
  });
  it("keeps paise and pads them", () => {
    expect(upiAmount(10005n)).toBe("100.05");
    expect(upiAmount(50n)).toBe("0.50");
  });
  it("gives no link for a bad UPI ID or nothing due", () => {
    expect(upiPayUrl({ vpa: "not an id", name: "A", paise: 100n })).toBeNull();
    expect(upiPayUrl({ vpa: "a@bank", name: "A", paise: 0n })).toBeNull();
  });
  it("encodes names with symbols so the link stays valid", () => {
    expect(upiPayUrl({ vpa: "ab@bank", name: "A & B / Co", paise: 100n })).toContain("pn=A%20%26%20B%20%2F%20Co");
  });
});
