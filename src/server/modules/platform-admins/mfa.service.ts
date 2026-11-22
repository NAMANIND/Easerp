import QRCode from "qrcode";
import { db } from "../../db/client";
import { audit } from "../../audit";
import type { AdminCtx } from "../../auth/context";
import { verifyPassword } from "../../auth/password";
import { appSecret } from "../../env";
import { AppError, invalidState } from "../../http/errors";
import { decryptSecret, encryptSecret } from "../../security/crypto";
import { consumeBackupCode, hashBackupCode, isTotpFormat, makeBackupCodes, newTotpSecret, totpUri, verifyTotp } from "../../security/mfa";

/** Wrong codes allowed per person in the window before further tries are refused. */
export const MFA_MAX_FAILURES = 5;
export const MFA_WINDOW_MINUTES = 15;
const FAILED = "admin.mfa.failed";

interface AdminFactorRow { id: string; userId: string; mfaEnabled: boolean; mfaSecret: string | null; mfaBackupCodes: string[]; mfaLastStep: number | null }

/** Refuse more tries after too many recent wrong codes (counted from the audit log). */
export async function assertMfaNotThrottled(userId: string) {
  const since = new Date(Date.now() - MFA_WINDOW_MINUTES * 60_000);
  const failures = await db.auditLog.count({ where: { actorUserId: userId, action: FAILED, createdAt: { gte: since } } });
  if (failures >= MFA_MAX_FAILURES) throw new AppError("RATE_LIMITED", `Too many wrong codes. Try again in ${MFA_WINDOW_MINUTES} minutes.`);
}

/**
 * Check a 6-digit app code or a backup code for this admin. A TOTP code works once (replay-proof);
 * a backup code is consumed. Wrong codes are counted toward the throttle. Returns true when accepted.
 */
export async function verifySecondFactor(admin: AdminFactorRow, rawCode: string): Promise<boolean> {
  await assertMfaNotThrottled(admin.userId);
  const code = rawCode.trim();
  let ok = false;

  if (isTotpFormat(code) && admin.mfaSecret) {
    const r = verifyTotp(decryptSecret(admin.mfaSecret, appSecret(), "admin-mfa"), code, { lastStep: admin.mfaLastStep });
    if (r.ok) {
      // Only one request may claim a time step: the update succeeds for the first caller only.
      const claimed = await db.platformAdmin.updateMany({ where: { id: admin.id, OR: [{ mfaLastStep: null }, { mfaLastStep: { lt: r.step } }] }, data: { mfaLastStep: r.step } });
      ok = claimed.count === 1;
    }
  } else if (code.length > 0 && admin.mfaBackupCodes.length > 0) {
    const remaining = consumeBackupCode(admin.mfaBackupCodes, code);
    if (remaining) {
      const used = await db.platformAdmin.updateMany({ where: { id: admin.id, mfaBackupCodes: { has: hashBackupCode(code) } }, data: { mfaBackupCodes: { set: remaining } } });
      ok = used.count === 1;
      if (ok) await audit({ actorUserId: admin.userId, actorIsAdmin: true, action: "admin.mfa.backup_used", entityType: "platform_admin", entityId: admin.id, after: { remaining: remaining.length } });
    }
  }

  if (!ok) await audit({ actorUserId: admin.userId, actorIsAdmin: true, action: FAILED, entityType: "platform_admin", entityId: admin.id });
  return ok;
}

const getAdmin = (id: string) => db.platformAdmin.findUniqueOrThrow({ where: { id }, select: { id: true, userId: true, mfaEnabled: true, mfaSecret: true, mfaBackupCodes: true, mfaLastStep: true } });

const invalidCode = () => new AppError("VALIDATION", "That code is not right", { code: "That code is not right" });

/** Step 1: make a secret and show it as a QR code. Nothing is switched on until a code is confirmed. */
export async function mfaSetup(ctx: AdminCtx) {
  const admin = await getAdmin(ctx.adminId);
  if (admin.mfaEnabled) throw invalidState("Two-step sign-in is already on. Turn it off first to set it up again.");
  const secret = newTotpSecret();
  await db.platformAdmin.update({ where: { id: admin.id }, data: { mfaSecret: encryptSecret(secret, appSecret(), "admin-mfa"), mfaBackupCodes: [], mfaLastStep: null } });
  const otpauthUrl = totpUri(secret, ctx.user.email ?? "admin");
  return { secret, otpauthUrl, qrDataUrl: await QRCode.toDataURL(otpauthUrl, { margin: 1, width: 220 }) };
}

/** Step 2: confirm with a code from the app. Turns it on and returns the backup codes, once. */
export async function mfaEnable(ctx: AdminCtx, code: string) {
  const admin = await getAdmin(ctx.adminId);
  if (admin.mfaEnabled) throw invalidState("Two-step sign-in is already on");
  if (!admin.mfaSecret) throw invalidState("Start the setup first");
  await assertMfaNotThrottled(admin.userId);
  const r = verifyTotp(decryptSecret(admin.mfaSecret, appSecret(), "admin-mfa"), code);
  if (!r.ok) {
    await audit({ actorUserId: ctx.user.id, actorIsAdmin: true, action: FAILED, entityType: "platform_admin", entityId: admin.id });
    throw invalidCode();
  }
  const { plain, hashes } = makeBackupCodes(8);
  await db.platformAdmin.update({ where: { id: admin.id }, data: { mfaEnabled: true, mfaBackupCodes: hashes, mfaLastStep: r.step } });
  await audit({ actorUserId: ctx.user.id, actorIsAdmin: true, action: "admin.mfa.enable", entityType: "platform_admin", entityId: admin.id });
  return { backupCodes: plain };
}

/** Turn it off. Needs the password and a current code (or a backup code). */
export async function mfaDisable(ctx: AdminCtx, password: string, code: string) {
  const admin = await getAdmin(ctx.adminId);
  if (!admin.mfaEnabled) throw invalidState("Two-step sign-in is not on");
  if (!ctx.user.passwordHash || !(await verifyPassword(ctx.user.passwordHash, password))) {
    throw new AppError("VALIDATION", "Wrong password", { password: "Wrong password" });
  }
  if (!(await verifySecondFactor(admin, code))) throw invalidCode();
  await db.platformAdmin.update({ where: { id: admin.id }, data: { mfaEnabled: false, mfaSecret: null, mfaBackupCodes: [], mfaLastStep: null } });
  await audit({ actorUserId: ctx.user.id, actorIsAdmin: true, action: "admin.mfa.disable", entityType: "platform_admin", entityId: admin.id });
  return { mfaEnabled: false };
}

export async function myMfaState(adminId: string) {
  const a = await db.platformAdmin.findUniqueOrThrow({ where: { id: adminId }, select: { mfaEnabled: true, mfaBackupCodes: true } });
  return { mfaEnabled: a.mfaEnabled, backupCodesLeft: a.mfaEnabled ? a.mfaBackupCodes.length : 0 };
}
