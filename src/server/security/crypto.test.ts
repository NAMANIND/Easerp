import { describe, expect, it } from "vitest";
import { decryptSecret, encryptSecret, safeEqual, sha256 } from "./crypto";

const SECRET = "test-secret-with-more-than-16-chars";

describe("encryptSecret / decryptSecret", () => {
  it("round-trips text, including unicode", () => {
    for (const plain of ["JBSWY3DPEHPK3PXP", "", "पासवर्ड ₹100 🔐"]) {
      expect(decryptSecret(encryptSecret(plain, SECRET), SECRET)).toBe(plain);
    }
  });
  it("produces a different ciphertext each time (random IV) and never contains the plaintext", () => {
    const a = encryptSecret("JBSWY3DPEHPK3PXP", SECRET);
    const b = encryptSecret("JBSWY3DPEHPK3PXP", SECRET);
    expect(a).not.toBe(b);
    expect(a).not.toContain("JBSWY3DPEHPK3PXP");
    expect(a.startsWith("v1.")).toBe(true);
  });
  it("refuses the wrong secret", () => {
    const enc = encryptSecret("hello", SECRET);
    expect(() => decryptSecret(enc, "another-secret-with-16-chars!!")).toThrow();
  });
  it("refuses a tampered value", () => {
    const [v, iv, tag, data] = encryptSecret("hello", SECRET).split(".");
    const flipped = data!.slice(0, -2) + (data!.endsWith("AA") ? "BB" : "AA");
    expect(() => decryptSecret([v, iv, tag, flipped].join("."), SECRET)).toThrow();
    expect(() => decryptSecret("not-encrypted", SECRET)).toThrow();
  });
  it("keeps purposes separate", () => {
    const enc = encryptSecret("hello", SECRET, "mfa");
    expect(() => decryptSecret(enc, SECRET, "something-else")).toThrow();
    expect(decryptSecret(enc, SECRET, "mfa")).toBe("hello");
  });
});

describe("hashing helpers", () => {
  it("sha256 is stable hex", () => {
    expect(sha256("abc")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  });
  it("safeEqual compares without throwing on different lengths", () => {
    expect(safeEqual("abc", "abc")).toBe(true);
    expect(safeEqual("abc", "abd")).toBe(false);
    expect(safeEqual("abc", "abcd")).toBe(false);
  });
});
