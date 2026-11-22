import { randomBytes } from "node:crypto";
import { generateSecret, generateSync, generateURI, verifySync } from "otplib";
import { safeEqual, sha256 } from "./crypto";

/** Pure two-step sign-in helpers (TOTP + one-time backup codes). No database, no environment: easy to test. */

const PERIOD = 30;
/** Accept the current 30-second code and the ones just before and after it (clock drift). */
const TOLERANCE_SECONDS = 30;

export const newTotpSecret = () => generateSecret();

export const totpUri = (secret: string, accountLabel: string, issuer = "Easerp") => generateURI({ issuer, label: accountLabel, secret });

export const isTotpFormat = (code: string) => /^\d{6}$/.test(code.replace(/\s/g, ""));

/**
 * Check a 6-digit code. `lastStep` is the last accepted time step: a code from that step or earlier is refused,
 * so the same code cannot be used twice. Returns the step to remember on success.
 */
export function verifyTotp(secret: string, code: string, opts: { lastStep?: number | null; epoch?: number } = {}): { ok: true; step: number } | { ok: false } {
  const token = code.replace(/\s/g, "");
  if (!/^\d{6}$/.test(token)) return { ok: false };
  const r = verifySync({ secret, token, epochTolerance: TOLERANCE_SECONDS, ...(opts.epoch !== undefined ? { epoch: opts.epoch } : {}) });
  if (!r.valid) return { ok: false };
  const step = (r as { timeStep: number }).timeStep;
  if (opts.lastStep != null && step <= opts.lastStep) return { ok: false };
  return { ok: true, step };
}

/** A code for tests and tooling. */
export const totpNow = (secret: string, epoch?: number) => generateSync({ secret, ...(epoch !== undefined ? { epoch } : {}) });

export const TOTP_PERIOD_SECONDS = PERIOD;

// ── backup codes ────────────────────────────────────────────────────────────
const ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789"; // no look-alikes (0/o, 1/l/i)

/** Normalise what a person typed: lowercase, strip spaces and dashes. */
export const normalizeBackupCode = (c: string) => c.toLowerCase().replace(/[\s-]/g, "");
export const hashBackupCode = (c: string) => sha256(normalizeBackupCode(c));

/** Make `count` readable one-time codes like "k7m2-9xqp". Returns the plain codes (show once) and their hashes (store). */
export function makeBackupCodes(count = 8): { plain: string[]; hashes: string[] } {
  const plain = Array.from({ length: count }, () => {
    const b = randomBytes(8);
    const chars = Array.from(b, (n) => ALPHABET[n % ALPHABET.length]).join("");
    return `${chars.slice(0, 4)}-${chars.slice(4)}`;
  });
  return { plain, hashes: plain.map(hashBackupCode) };
}

/** If `code` matches a stored hash, return the list with that hash removed (consumed). Otherwise null. */
export function consumeBackupCode(storedHashes: string[], code: string): string[] | null {
  const h = hashBackupCode(code);
  const i = storedHashes.findIndex((s) => safeEqual(s, h));
  if (i === -1) return null;
  return storedHashes.filter((_, n) => n !== i);
}
