import { normEmail, normPhone } from "@/shared/identity";
import { db } from "../../db/client";
import { conflict } from "../../http/errors";

/** Rows that could be this same person: matches on email or phone (either spelling of the phone). */
export const identityMatch = (email: string | null, phone: string | null) => [
  ...(email ? [{ email }] : []),
  ...(phone ? [{ phone }] : []),
];

/**
 * Refuse a second invite for the same person in the same business: someone who is already on the team, or who already
 * has an invite waiting, cannot be invited again. (Removing the waiting invite first is the way to start over.)
 */
export async function assertNotAlreadyInvited(orgId: string, input: { email?: string | null; phone?: string | null }) {
  const email = normEmail(input.email);
  const phone = normPhone(input.phone);
  const who = identityMatch(email, phone);
  if (who.length === 0) return;
  const user = await db.user.findFirst({ where: { OR: who }, select: { id: true } });
  if (user && (await db.membership.findFirst({ where: { orgId, userId: user.id } }))) throw conflict("That person is already on your team");
  const waiting = await db.invite.findFirst({ where: { orgId, acceptedAt: null, expiresAt: { gt: new Date() }, OR: who } });
  if (waiting) throw conflict("An invite for that email or phone is already waiting. Delete it first if you want to send a new one.");
}
