import { appSecret } from "../env";
import { signToken, verifyToken, type SharePayload } from "./share-token-core";

/**
 * Signed, expiring links for sharing a document with someone who has no login (a customer opening a bill).
 * Stateless: nothing is stored, so tokens cannot be listed or revoked; they stop working at expiry, and the page
 * they open refuses a voided document.
 */
export const signShareToken = (p: { kind: "bill"; orgId: string; id: string }, ttlDays = 30) => signToken(p, appSecret(), ttlDays);
export const verifyShareToken = (token: string): SharePayload | null => verifyToken(token, appSecret());
export type { SharePayload };
