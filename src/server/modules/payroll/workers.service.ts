import type { Prisma } from "@prisma/client";
import type { z } from "zod";
import { audit } from "../../audit";
import type { TenantCtx } from "../../auth/context";
import { conflict, invalidState, notFound } from "../../http/errors";
import { pageArgs, paginate } from "../../http/pagination";
import { rateOn, todayIST } from "./calc";
import type { addRateBody, createWorkerBody, listWorkersQuery, setSitesBody, updateWorkerBody } from "./schemas";
import { balanceOf, balances, isAdminActor, requireWorker } from "./shared";

const who = (ctx: TenantCtx) => ({ orgId: ctx.orgId, actorUserId: ctx.user.id, actorIsAdmin: isAdminActor(ctx) });

/** Each assignment with the rate in force today. */
async function sitesWithRate(ctx: TenantCtx, workerId: string) {
  const today = todayIST();
  const rows = await ctx.db.workerSite.findMany({
    where: { workerId },
    include: { site: { select: { id: true, name: true } }, rates: { orderBy: { effectiveFrom: "desc" } } },
    orderBy: { site: { name: "asc" } },
  });
  return rows.map((ws) => ({
    id: ws.id,
    siteId: ws.siteId,
    siteName: ws.site.name,
    cycle: ws.cycle,
    active: ws.active,
    ratePerDay: rateOn(ws.rates, today)?.ratePerDay ?? null,
  }));
}

// ── list ────────────────────────────────────────────────────────────────────
export async function listWorkers(ctx: TenantCtx, q: z.infer<typeof listWorkersQuery>) {
  const bal = await balances(ctx);
  const where: Prisma.WorkerWhereInput = { leftOn: q.filter === "left" ? { not: null } : null };
  if (q.q) where.OR = [{ name: { contains: q.q, mode: "insensitive" } }, { phone: { contains: q.q } }];
  if (q.siteId) where.sites = { some: { siteId: q.siteId, active: true } };
  if (q.filter === "weekly" || q.filter === "daily" || q.filter === "monthly") {
    where.sites = { some: { active: true, cycle: q.filter.toUpperCase() as "DAILY" | "WEEKLY" | "MONTHLY", ...(q.siteId ? { siteId: q.siteId } : {}) } };
  }
  if (q.filter === "to_pay") where.id = { in: [...bal].filter(([, b]) => b.toPayNow > 0n).map(([id]) => id) };
  if (q.filter === "owes_advance") where.id = { in: [...bal].filter(([, b]) => b.balance < 0n).map(([id]) => id) };

  const rows = await ctx.db.worker.findMany({
    where,
    orderBy: [{ name: "asc" }, { id: "asc" }],
    include: { sites: { where: { active: true }, include: { site: { select: { name: true } }, rates: { orderBy: { effectiveFrom: "desc" } } } } },
    ...pageArgs(q),
  });
  const { items, nextCursor } = paginate(rows, q.limit);
  const today = todayIST();
  return {
    nextCursor,
    items: items.map(({ sites, ...w }) => ({
      ...w,
      sites: sites.map((s) => ({ siteId: s.siteId, siteName: s.site.name, cycle: s.cycle, ratePerDay: rateOn(s.rates, today)?.ratePerDay ?? null })),
      ...balanceOf(bal, w.id),
    })),
  };
}

// ── detail ──────────────────────────────────────────────────────────────────
export async function getWorker(ctx: TenantCtx, id: string) {
  const worker = await requireWorker(ctx, id);
  const [sites, bal, lastPayout] = await Promise.all([
    sitesWithRate(ctx, id),
    balances(ctx, [id]),
    ctx.db.payout.aggregate({ where: { workerId: id, voidedAt: null }, _max: { date: true } }),
  ]);
  const since = lastPayout._max.date;
  const adv = await ctx.db.workerLedgerEntry.aggregate({
    where: { workerId: id, type: "ADVANCE", voidedAt: null, ...(since ? { date: { gt: since } } : {}) },
    _sum: { amount: true },
  });
  return { ...worker, sites, ...balanceOf(bal, id), advancesSinceLastPayout: -(adv._sum.amount ?? 0n), lastPayoutDate: since ? since.toISOString().slice(0, 10) : null };
}

// ── create / update ─────────────────────────────────────────────────────────
async function assertSites(ctx: TenantCtx, siteIds: string[]) {
  const found = await ctx.db.site.count({ where: { id: { in: siteIds } } });
  if (found !== new Set(siteIds).size) throw notFound("Site");
}

export async function createWorker(ctx: TenantCtx, input: z.infer<typeof createWorkerBody>) {
  const { sites, ...profile } = input;
  await assertSites(ctx, sites.map((s) => s.siteId));
  if (new Set(sites.map((s) => s.siteId)).size !== sites.length) throw conflict("A site appears twice");
  const today = todayIST();

  const workerId = await ctx.db.$transaction(async (tx) => {
    const worker = await tx.worker.create({ data: { ...profile, joinedOn: profile.joinedOn ?? today } as never });
    for (const s of sites) {
      const ws = await tx.workerSite.create({ data: { workerId: worker.id, siteId: s.siteId, cycle: s.cycle } as never });
      if (s.ratePerDay) await tx.workerRate.create({ data: { workerSiteId: ws.id, ratePerDay: s.ratePerDay, effectiveFrom: profile.joinedOn ?? today } as never });
    }
    await audit({ ...who(ctx), action: "worker.create", entityType: "worker", entityId: worker.id, after: { ...profile, sites } }, tx as never);
    return worker.id;
  });
  return getWorker(ctx, workerId);
}

export async function updateWorker(ctx: TenantCtx, id: string, input: z.infer<typeof updateWorkerBody>) {
  const before = await requireWorker(ctx, id);
  const { left, ...fields } = input;
  const warnings: string[] = [];
  const data: Prisma.WorkerUpdateInput = { ...fields };
  if (left === true) {
    data.leftOn = todayIST();
    const b = balanceOf(await balances(ctx, [id]), id).balance;
    if (b !== 0n) warnings.push(b > 0n ? "Worker still has money owed to them" : "Worker still owes an advance");
  } else if (left === false) {
    data.leftOn = null;
  }
  const updated = await ctx.db.worker.update({ where: { id }, data });
  await audit({ ...who(ctx), action: "worker.update", entityType: "worker", entityId: id, before, after: input });
  return { ...updated, warnings };
}

// ── sites & rates ───────────────────────────────────────────────────────────
export const listWorkerSites = async (ctx: TenantCtx, workerId: string) => {
  await requireWorker(ctx, workerId);
  return sitesWithRate(ctx, workerId);
};

export async function setWorkerSites(ctx: TenantCtx, workerId: string, input: z.infer<typeof setSitesBody>) {
  await requireWorker(ctx, workerId);
  await assertSites(ctx, input.sites.map((s) => s.siteId));
  const today = todayIST();

  await ctx.db.$transaction(async (tx) => {
    for (const s of input.sites) {
      let ws = await tx.workerSite.findFirst({ where: { workerId, siteId: s.siteId }, include: { rates: true } });
      if (ws) {
        await tx.workerSite.update({ where: { id: ws.id }, data: { cycle: s.cycle, active: s.active } });
      } else {
        const created = await tx.workerSite.create({ data: { workerId, siteId: s.siteId, cycle: s.cycle, active: s.active } as never });
        ws = { ...created, rates: [] };
      }
      const from = s.effectiveFrom ?? today;
      const current = rateOn(ws.rates, from)?.ratePerDay;
      if (s.ratePerDay && s.ratePerDay !== current) {
        await tx.workerRate.create({ data: { workerSiteId: ws.id, ratePerDay: s.ratePerDay, effectiveFrom: from } as never });
      }
    }
    await audit({ ...who(ctx), action: "worker.sites.update", entityType: "worker", entityId: workerId, after: input }, tx as never);
  });
  return sitesWithRate(ctx, workerId);
}

export async function listRates(ctx: TenantCtx, workerId: string) {
  await requireWorker(ctx, workerId);
  const rows = await ctx.db.workerRate.findMany({
    where: { workerSite: { workerId } },
    orderBy: [{ effectiveFrom: "desc" }],
    include: { workerSite: { select: { siteId: true, site: { select: { name: true } } } } },
  });
  return rows.map(({ workerSite, ...r }) => ({ ...r, siteId: workerSite.siteId, siteName: workerSite.site.name }));
}

export async function addRate(ctx: TenantCtx, workerId: string, input: z.infer<typeof addRateBody>) {
  await requireWorker(ctx, workerId);
  const ws = await ctx.db.workerSite.findFirst({ where: { workerId, siteId: input.siteId } });
  if (!ws) throw notFound("Site assignment");
  const dup = await ctx.db.workerRate.findFirst({ where: { workerSiteId: ws.id, effectiveFrom: input.effectiveFrom } });
  const rate = dup
    ? await ctx.db.workerRate.update({ where: { id: dup.id }, data: { ratePerDay: input.ratePerDay } })
    : await ctx.db.workerRate.create({ data: { workerSiteId: ws.id, ratePerDay: input.ratePerDay, effectiveFrom: input.effectiveFrom } as never });
  await audit({ ...who(ctx), action: "worker.rate.set", entityType: "worker", entityId: workerId, after: { ...input, ratePerDay: input.ratePerDay.toString() } });
  return rate;
}

/**
 * Remove a worker added by mistake. Anyone with attendance, pay or advance history keeps it, so they cannot be erased:
 * mark them as Left instead (history stays, they drop out of the working lists).
 */
export async function deleteWorker(ctx: TenantCtx, id: string) {
  const w = await ctx.db.worker.findFirst({ where: { id } });
  if (!w) throw notFound("Worker");
  const [attendance, ledger, payouts] = await Promise.all([
    ctx.db.attendance.count({ where: { workerId: id } }),
    ctx.db.workerLedgerEntry.count({ where: { workerId: id } }),
    ctx.db.payout.count({ where: { workerId: id } }),
  ]);
  if (attendance + ledger + payouts > 0) {
    throw invalidState(`${w.name} has attendance or pay records, so they cannot be deleted. Mark them as Left instead. Their history stays.`);
  }
  await ctx.db.worker.delete({ where: { id } });
  await audit({ orgId: ctx.orgId, actorUserId: ctx.user.id, actorIsAdmin: ctx.actingAdminId !== null, action: "worker.delete", entityType: "worker", entityId: id, before: w });
  return { done: true };
}
