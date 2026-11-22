import { describe, expect, it } from "vitest";
import { consumeBackupCode, hashBackupCode, isTotpFormat, makeBackupCodes, newTotpSecret, normalizeBackupCode, totpNow, totpUri, verifyTotp } from "./mfa";

const T0 = 1_800_000_000; // fixed clock so the tests do not depend on the real time

describe("verifyTotp", () => {
  const secret = newTotpSecret();
  const code = totpNow(secret, T0);

  it("accepts the current code and returns its time step", () => {
    const r = verifyTotp(secret, code, { epoch: T0 });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.step).toBe(Math.floor(T0 / 30));
  });
  it("tolerates one step of clock drift either way, but not two", () => {
    expect(verifyTotp(secret, totpNow(secret, T0 - 30), { epoch: T0 }).ok).toBe(true);
    expect(verifyTotp(secret, totpNow(secret, T0 + 30), { epoch: T0 }).ok).toBe(true);
    expect(verifyTotp(secret, totpNow(secret, T0 - 90), { epoch: T0 }).ok).toBe(false);
    expect(verifyTotp(secret, totpNow(secret, T0 + 90), { epoch: T0 }).ok).toBe(false);
  });
  it("rejects wrong, short, long and non-numeric codes", () => {
    const wrong = code === "000000" ? "111111" : "000000";
    for (const bad of [wrong, "12345", "1234567", "abcdef", ""]) expect(verifyTotp(secret, bad, { epoch: T0 }).ok).toBe(false);
  });
  it("accepts a code typed with spaces", () => {
    expect(verifyTotp(secret, `${code.slice(0, 3)} ${code.slice(3)}`, { epoch: T0 }).ok).toBe(true);
  });
  it("refuses a replay of an already used step, and accepts a later one", () => {
    const first = verifyTotp(secret, code, { epoch: T0 });
    expect(first.ok).toBe(true);
    const lastStep = first.ok ? first.step : null;
    expect(verifyTotp(secret, code, { epoch: T0, lastStep }).ok).toBe(false);
    expect(verifyTotp(secret, totpNow(secret, T0 - 30), { epoch: T0, lastStep }).ok).toBe(false); // older step
    expect(verifyTotp(secret, totpNow(secret, T0 + 30), { epoch: T0, lastStep }).ok).toBe(true); // next step
  });
  it("does not accept another secret's code", () => {
    const other = newTotpSecret();
    expect(verifyTotp(other, code, { epoch: T0 }).ok).toBe(code === totpNow(other, T0));
  });
  it("detects the 6-digit format", () => {
    expect(isTotpFormat("123456")).toBe(true);
    expect(isTotpFormat("123 456")).toBe(true);
    expect(isTotpFormat("k7m2-9xqp")).toBe(false);
  });
  it("builds a standard otpauth link", () => {
    const uri = totpUri(secret, "admin@example.com");
    expect(uri.startsWith("otpauth://totp/Easerp:")).toBe(true);
    expect(uri).toContain(`secret=${secret}`);
    expect(uri).toContain("issuer=Easerp");
  });
});

describe("backup codes", () => {
  it("makes 8 unique readable codes whose hashes match", () => {
    const { plain, hashes } = makeBackupCodes();
    expect(plain).toHaveLength(8);
    expect(new Set(plain).size).toBe(8);
    for (const c of plain) expect(c).toMatch(/^[a-z2-9]{4}-[a-z2-9]{4}$/);
    expect(hashes).toEqual(plain.map(hashBackupCode));
    expect(hashes.every((h) => /^[0-9a-f]{64}$/.test(h))).toBe(true);
    expect(JSON.stringify(hashes)).not.toContain(plain[0]!);
  });
  it("normalises case, spaces and dashes when hashing", () => {
    expect(normalizeBackupCode(" K7M2-9XQP ")).toBe("k7m29xqp");
    expect(hashBackupCode("K7M2-9XQP")).toBe(hashBackupCode("k7m2 9xqp"));
  });
  it("consumes exactly one code, once", () => {
    const { plain, hashes } = makeBackupCodes();
    const after = consumeBackupCode(hashes, plain[3]!.toUpperCase());
    expect(after).not.toBeNull();
    expect(after).toHaveLength(7);
    expect(after).not.toContain(hashes[3]);
    expect(consumeBackupCode(after!, plain[3]!)).toBeNull(); // already used
    expect(consumeBackupCode(after!, plain[0]!)).toHaveLength(6); // others still work
  });
  it("rejects an unknown code and leaves the list alone", () => {
    const { hashes } = makeBackupCodes();
    expect(consumeBackupCode(hashes, "zzzz-zzzz")).toBeNull();
    expect(consumeBackupCode([], "zzzz-zzzz")).toBeNull();
  });
});
