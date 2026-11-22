import { describe, expect, it } from "vitest";
import { signToken as signShareToken, verifyToken as verify } from "./share-token-core";

const S = "test-secret-123456789";
const verifyShareToken = (t: string) => verify(t, S);

describe("share token", () => {
  const base = { kind: "bill" as const, orgId: "org1", id: "bill1" };
  it("round-trips", () => {
    const { token } = signShareToken(base, S);
    expect(verifyShareToken(token)).toMatchObject({ k: "bill", o: "org1", i: "bill1" });
  });
  it("rejects a tampered payload or signature", () => {
    const { token } = signShareToken(base, S);
    const [body, sig] = token.split(".");
    const forged = Buffer.from(JSON.stringify({ k: "bill", o: "other", i: "bill1", e: Date.now() + 1e9 })).toString("base64url");
    expect(verifyShareToken(`${forged}.${sig}`)).toBeNull();
    expect(verifyShareToken(`${body}.${sig}x`)).toBeNull();
    expect(verifyShareToken("garbage")).toBeNull();
  });
  it("expires", () => {
    const { token } = signShareToken(base, S, 1, Date.now() - 2 * 86_400_000);
    expect(verifyShareToken(token)).toBeNull();
  });
});
