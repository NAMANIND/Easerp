import { createHmac } from "node:crypto";
import { safeEqual } from "./crypto";

/** Pure token logic with an explicit secret (unit tested without any environment). */
export interface SharePayload { k: "bill"; o: string; i: string; e: number }

const sign = (body: string, secret: string) => createHmac("sha256", secret).update(`share:${body}`).digest("base64url");

export function signToken(p: { kind: "bill"; orgId: string; id: string }, secret: string, ttlDays = 30, now = Date.now()): { token: string; expiresAt: Date } {
  const exp = now + ttlDays * 86_400_000;
  const body = Buffer.from(JSON.stringify({ k: p.kind, o: p.orgId, i: p.id, e: exp } satisfies SharePayload)).toString("base64url");
  return { token: `${body}.${sign(body, secret)}`, expiresAt: new Date(exp) };
}

export function verifyToken(token: string, secret: string, now = Date.now()): SharePayload | null {
  const [body, sig] = token.split(".");
  if (!body || !sig || !safeEqual(sig, sign(body, secret))) return null;
  try {
    const p = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as SharePayload;
    return p.k === "bill" && p.o && p.i && p.e > now ? p : null;
  } catch {
    return null;
  }
}
