import type { z } from "zod";
import { audit } from "../../audit";
import type { TenantCtx } from "../../auth/context";
import { AppError, conflict, invalidState, notFound } from "../../http/errors";
import { actor, rawTx, spentByParent, syncFundFinished, tracedByChild } from "./helpers";
import { wouldCycle } from "./math";
import type { Tx } from "./posting";
import type { createLinkBody, createLinkTypeBody, updateLinkTypeBody } from "./schemas";

// ── link types (managed in settings; no free text on a link) ────────────────
export const listLinkTypes = (ctx: TenantCtx) =>
  ctx.db.linkType.findMany({ orderBy: [{ isSystem: "desc" }, { name: "asc" }], include: { _count: { select: { links: true } } } });

export async function createLinkType(ctx: TenantCtx, input: z.infer<typeof createLinkTypeBody>) {
  if (await ctx.db.linkType.findFirst({ where: { name: input.name } })) throw conflict("A link type with that name exists");
  const t = await ctx.db.linkType.create({ data: input as never });
  await audit({ orgId: ctx.orgId, ...actor(ctx), action: "link_type.create", entityType: "link_type", entityId: t.id, after: input });
  return t;
}

export async function updateLinkType(ctx: TenantCtx, id: string, input: z.infer<typeof updateLinkTypeBody>) {
  const before = await ctx.db.linkType.findFirst({ where: { id }, include: { _count: { select: { links: true } } } });
  if (!before) throw notFound("Link type");
  if (before.isSystem && (input.name !== undefined || input.active === false || input.tracksAmount !== undefined)) {
    throw invalidState("Built-in link types cannot be renamed, hidden or changed");
  }
  if (input.tracksAmount !== undefined && input.tracksAmount !== before.tracksAmount && before._count.links > 0) {
    throw invalidState("This type is already used by links; create a new type instead of changing how it counts amounts");
  }
  if (input.name && input.name !== before.name && (await ctx.db.linkType.findFirst({ where: { name: input.name } }))) {
    throw conflict("A link type with that name exists");
  }
  const t = await ctx.db.linkType.update({ where: { id }, data: input });
  await audit({ orgId: ctx.orgId, ...actor(ctx), action: "link_type.update", entityType: "link_type", entityId: id, before: { name: before.name, active: before.active }, after: input });
  return t;
}

// ── links between transactions ──────────────────────────────────────────────
const summary = { select: { id: true, direction: true, amount: true, date: true, counterpartyName: true, note: true, voidedAt: true } } as const;

export const listLinks = (ctx: TenantCtx, txnId: string) =>
  ctx.db.txnLink.findMany({
    where: { OR: [{ parentTxnId: txnId }, { childTxnId: txnId }] },
    include: { linkType: true, parent: summary, child: summary },
    orderBy: { createdAt: "asc" },
  });

/** Everything reachable downward from `start` through live links, as parent→child edges (depth-capped). */
async function edgesBelow(tx: Tx, start: string) {
  const edges: { parent: string; child: string }[] = [];
  let frontier = [start];
  for (let depth = 0; depth < 25 && frontier.length; depth++) {
    const rows = await tx.txnLink.findMany({ where: { parentTxnId: { in: frontier }, voidedAt: null }, select: { parentTxnId: true, childTxnId: true } });
    edges.push(...rows.map((r) => ({ parent: r.parentTxnId, child: r.childTxnId })));
    frontier = rows.map((r) => r.childTxnId);
  }
  return edges;
}

/**
 * Link two transactions (at entry time or any time later). Rules: not itself, both live and in this org,
 * no loops, and for amount-tracking types neither side can be over-covered.
 */
export async function createLink(ctx: TenantCtx, input: z.infer<typeof createLinkBody>) {
  if (input.parentTxnId === input.childTxnId) throw new AppError("VALIDATION", "A transaction cannot be linked to itself");

  return ctx.db.$transaction(async (tx) => {
    const [parent, child, type] = await Promise.all([
      tx.moneyTxn.findFirst({ where: { id: input.parentTxnId, voidedAt: null } }),
      tx.moneyTxn.findFirst({ where: { id: input.childTxnId, voidedAt: null } }),
      tx.linkType.findFirst({ where: { id: input.linkTypeId, active: true } }),
    ]);
    if (!parent) throw notFound("Parent transaction");
    if (!child) throw notFound("Child transaction");
    if (!type) throw notFound("Link type");

    if (await tx.txnLink.findFirst({ where: { parentTxnId: parent.id, childTxnId: child.id, linkTypeId: type.id, voidedAt: null } })) {
      throw conflict("These two are already linked that way");
    }
    if (wouldCycle(await edgesBelow(tx, child.id), parent.id, child.id)) throw invalidState("That link would create a loop");

    let amount: bigint | null = null;
    if (type.tracksAmount) {
      // Money can only be traced to a fund held in the same account it was paid from.
      if (parent.direction === "IN" && child.direction === "OUT" && parent.accountId !== child.accountId) {
        const held = await tx.moneyAccount.findFirst({ where: { id: parent.accountId }, select: { name: true } });
        throw new AppError("VALIDATION", `That fund is held in ${held?.name ?? "another account"}. A fund can only pay for entries made from the same account.`, { parentTxnId: "Held in a different account" });
      }
      if (!input.amount) throw new AppError("VALIDATION", "This link type needs an amount", { amount: "Required" });
      amount = input.amount;
      const used = (await spentByParent(tx, [parent.id])).get(parent.id) ?? 0n;
      if (used + amount > parent.amount) throw new AppError("FUND_EXHAUSTED", "That is more than the money-in has left");
      const covered = (await tracedByChild(tx, [child.id])).get(child.id) ?? 0n;
      if (covered + amount > child.amount) throw new AppError("OVERPAY", "That is more than the expense amount");
    } else if (input.amount) {
      throw new AppError("VALIDATION", "Amount is only for amount-tracking link types", { amount: "Not used by this type" });
    }

    const link = await tx.txnLink.create({
      data: { parentTxnId: parent.id, childTxnId: child.id, linkTypeId: type.id, amount, note: input.note ?? null, createdById: ctx.user.id } as never,
      include: { linkType: true },
    });
    if (type.tracksAmount) await syncFundFinished(tx, parent.id);
    await audit({ orgId: ctx.orgId, ...actor(ctx), action: "txn_link.create", entityType: "txn_link", entityId: link.id, after: { parent: parent.id, child: child.id, type: type.name, amount } }, rawTx(tx));
    return link;
  });
}

/** Links are voided, never deleted. A fund emptied by this link reopens when the link goes. */
export async function voidLink(ctx: TenantCtx, id: string, reason?: string) {
  return ctx.db.$transaction(async (tx) => {
    const link = await tx.txnLink.findFirst({ where: { id } });
    if (!link) throw notFound("Link");
    if (link.voidedAt) return link;
    const updated = await tx.txnLink.update({ where: { id }, data: { voidedAt: new Date() } });
    await syncFundFinished(tx, link.parentTxnId);
    await audit({ orgId: ctx.orgId, ...actor(ctx), action: "txn_link.void", entityType: "txn_link", entityId: id, reason: reason ?? null }, rawTx(tx));
    return updated;
  });
}
