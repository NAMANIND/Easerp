import { describe, expect, it } from "vitest";
import { mailtoUrl, toWhatsAppNumber, whatsappUrl } from "./phone";

describe("phone helpers", () => {
  it("adds the country code to Indian numbers", () => {
    expect(toWhatsAppNumber("98765 43210")).toBe("919876543210");
    expect(toWhatsAppNumber("09876543210")).toBe("919876543210");
    expect(toWhatsAppNumber("+91 98765-43210")).toBe("919876543210");
    expect(toWhatsAppNumber("")).toBeNull();
    expect(toWhatsAppNumber("123")).toBeNull();
  });
  it("builds links", () => {
    expect(whatsappUrl("Hi there", "9876543210")).toBe("https://wa.me/919876543210?text=Hi%20there");
    expect(whatsappUrl("Hi")).toBe("https://wa.me/?text=Hi");
    expect(mailtoUrl("Bill 1", "see link")).toBe("mailto:?subject=Bill%201&body=see%20link");
  });
});
