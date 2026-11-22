import type { TenantCtx } from "../../auth/context";
import { db } from "../../db/client";
import { tenantDb } from "../../db/tenant";
import { AppError, notFound } from "../../http/errors";
import { signShareToken, verifyShareToken } from "../../security/share-token";
import { formatINR } from "@/shared/money";
import { getBill } from "./bills";
import { renderBillPdf, type CopyChoice } from "./pdf/render";

/** A read-only context for ONE organization, used only after a share token has been verified. */
const systemCtx = (orgId: string) => ({ orgId, db: tenantDb(orgId) }) as unknown as TenantCtx;

/** Create a shareable link for a bill, plus ready-made text for WhatsApp / email. */
export async function createBillShare(ctx: TenantCtx, id: string, origin: string, ttlDays = 30) {
  const bill = (await getBill(ctx, id)) as unknown as { number: string; total: bigint; status: string; supplierSnapshot: { name: string }; customer: { name: string; phone: string | null } };
  if (bill.status !== "ACTIVE") throw new AppError("INVALID_STATE", "A voided bill cannot be shared");
  const { token, expiresAt } = signShareToken({ kind: "bill", orgId: ctx.orgId, id }, ttlDays);
  const url = `${origin}/share/${token}`;
  const business = bill.supplierSnapshot.name;
  const text = `Bill ${bill.number} from ${business} for ${formatINR(bill.total, { decimals: true })}.\nView or download it here: ${url}`;
  return { url, expiresAt, text, subject: `Bill ${bill.number} from ${business}`, phone: bill.customer.phone ?? null, customerName: bill.customer.name };
}

/** What the public page shows for a valid token. Throws NOT_FOUND for a bad or expired link. */
export async function publicBill(token: string) {
  const p = verifyShareToken(token);
  if (!p) throw notFound("This link");
  const ctx = systemCtx(p.o);
  const bill = await getBill(ctx, p.i).catch(() => null);
  if (!bill) throw notFound("This link");
  const org = await db.organization.findUnique({ where: { id: p.o }, select: { name: true, status: true } });
  if (!org || org.status !== "ACTIVE") throw notFound("This link");
  return { business: org.name, bill, cancelled: (bill as unknown as { status: string }).status !== "ACTIVE" };
}

export async function publicBillPdf(token: string, copy: CopyChoice = "none") {
  const p = verifyShareToken(token);
  if (!p) throw notFound("This link");
  const ctx = systemCtx(p.o);
  const bill = (await getBill(ctx, p.i).catch(() => null)) as unknown as { status: string } | null;
  if (!bill || bill.status !== "ACTIVE") throw notFound("This bill");
  return renderBillPdf(ctx, p.i, copy);
}
