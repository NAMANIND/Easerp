import { Prisma } from "@prisma/client";
import { AppError } from "../../http/errors";
import type { Tx } from "../money/posting";

/** Indian financial year label for a date: 2026-04-01 → "2026-27". `startMonth` is 1-12 (April = 4). */
export function fiscalYear(date: Date, startMonth = 4): string {
  const y = date.getUTCFullYear();
  const start = date.getUTCMonth() + 1 >= startMonth ? y : y - 1;
  return `${start}-${String((start + 1) % 100).padStart(2, "0")}`;
}

export function formatSeriesNumber(s: { prefix: string; padding: number; resetYearly: boolean }, next: number, fy: string) {
  return `${s.prefix}${s.resetYearly ? fy + "/" : ""}${String(next).padStart(s.padding, "0")}`;
}

/**
 * Take the next number from an org's series (BILL, PAYSLIP). The series row is locked
 * (`FOR UPDATE`) inside the caller's transaction, so two bills can never get the same number.
 */
export async function nextSeriesNumber(tx: Tx, orgId: string, key: string, date: Date): Promise<string> {
  const rows = await tx.$queryRaw<
    { id: string; prefix: string; next: number; padding: number; resetYearly: boolean; fyStartMonth: number; lastResetFy: string | null }[]
  >(Prisma.sql`SELECT id, prefix, next, padding, "resetYearly", "fyStartMonth", "lastResetFy" FROM number_series WHERE "orgId" = ${orgId} AND key = ${key} FOR UPDATE`);
  const s = rows[0];
  if (!s) throw new AppError("INVALID_STATE", `No number series "${key}" for this organization`);
  const fy = fiscalYear(date, s.fyStartMonth);
  const next = s.resetYearly && s.lastResetFy !== fy ? 1 : s.next;
  await tx.numberSeries.update({ where: { id: s.id }, data: { next: next + 1, lastResetFy: s.resetYearly ? fy : s.lastResetFy } });
  return formatSeriesNumber(s, next, fy);
}
