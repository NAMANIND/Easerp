import type { AttendanceStatus } from "@prisma/client";
import type { z } from "zod";
import { audit } from "../../audit";
import type { TenantCtx } from "../../auth/context";
import { forbidden, invalidState, notFound, AppError } from "../../http/errors";
import { UNITS, addDays, dayEarning, dueDate, rateForDay, todayIST } from "./calc";
import type { monthQuery, overviewQuery, saveAttendanceBody, sheetQuery, siteDayQuery } from "./schemas";
import { allowedSiteIds, assertSiteAllowed, isAdminActor, lastPayoutDate, requireWorker } from "./shared";

const units = (s: AttendanceStatus) => UNITS[s];

// ── one site, one day ───────────────────────────────────────────────────────
/** Everyone who works at the site, with their status for the day, today's rate and what they did yesterday. */
export async function getSiteDay(ctx: TenantCtx, q: z.infer<typeof siteDayQuery>) {
  await assertSiteAllowed(ctx, q.siteId);
  const rows = await ctx.db.attendance.findMany({ where: { siteId: q.siteId, date: q.date } });
  const marked = new Map(rows.map((r) => [r.workerId, r]));
  const sites = await ctx.db.workerSite.findMany({
    where: {
      siteId: q.siteId,
      OR: [{ active: true, worker: { OR: [{ leftOn: null }, { leftOn: { gte: q.date } }] } }, { workerId: { in: rows.map((r) => r.workerId) } }],
    },
    include: { worker: { select: { id: true, name: true, phone: true } }, rates: true },
    orderBy: { worker: { name: "asc" } },
  });
  const ids = sites.map((s) => s.workerId);
  const [yesterday, elsewhere] = await Promise.all([
    ctx.db.attendance.findMany({ where: { siteId: q.siteId, date: addDays(q.date, -1), workerId: { in: ids } } }),
    ctx.db.attendance.findMany({ where: { workerId: { in: ids }, date: q.date, siteId: { not: q.siteId } } }),
  ]);
  const yMap = new Map(yesterday.map((r) => [r.workerId, r.status]));
  const elseUnits = new Map<string, number>();
  for (const e of elsewhere) elseUnits.set(e.workerId, (elseUnits.get(e.workerId) ?? 0) + units(e.status));

  const workers = sites.map((ws) => {
    const a = marked.get(ws.workerId);
    const rate = rateForDay(ws.rates, q.date)?.ratePerDay ?? null;
    const other = elseUnits.get(ws.workerId) ?? 0;
    return {
      workerId: ws.workerId,
      name: ws.worker.name,
      phone: ws.worker.phone,
      cycle: ws.cycle,
      assigned: ws.active,
      ratePerDay: a?.rateSnapshot ?? rate,
      siteRatePerDay: rate,
      status: a?.status ?? null,
      overtimeHours: a ? Number(a.overtimeHours) : 0,
      note: a?.note ?? null,
      amount: a?.amount ?? 0n,
      yesterday: yMap.get(ws.workerId) ?? null,
      unitsElsewhere: other,
      doubleSiteWarning: a ? units(a.status) + other > 1 : false,
    };
  });

  const count = (s: AttendanceStatus) => workers.filter((w) => w.status === s).length;
  return {
    siteId: q.siteId,
    date: q.date,
    workers,
    summary: {
      present: count("PRESENT"),
      half: count("HALF"),
      absent: count("ABSENT"),
      pending: count("PENDING"),
      unmarked: workers.filter((w) => w.status === null).length,
      wages: workers.reduce((s, w) => s + w.amount, 0n),
    },
  };
}

// ── save a day ──────────────────────────────────────────────────────────────
interface Warning { workerId: string; code: "DOUBLE_SITE" | "BEFORE_LAST_PAYOUT" | "FUTURE_DATE"; message: string }

/**
 * Save attendance for one site and day. For each worker this writes the Attendance row (rate snapshot frozen on
 * first write) and keeps the matching EARNING ledger entry in sync. Re-saving a day edits it in place.
 */
export async function saveSiteDay(ctx: TenantCtx, input: z.infer<typeof saveAttendanceBody>) {
  await assertSiteAllowed(ctx, input.siteId);
  const settings = await ctx.db.orgSettings.findFirstOrThrow({});
  const overtimeMultiplier = Number(settings.overtimeMultiplier);
  const today = todayIST();
  const warnings: Warning[] = [];
  if (input.date > today) warnings.push({ workerId: "", code: "FUTURE_DATE", message: "This date is in the future" });
  if (new Set(input.entries.map((e) => e.workerId)).size !== input.entries.length) {
    throw new AppError("VALIDATION", "A worker appears twice", { entries: "Duplicate worker" });
  }

  const result = await ctx.db.$transaction(async (tx) => {
    let wages = 0n;
    let pending = 0;
    for (const [i, e] of input.entries.entries()) {
      const field = `entries.${i}.workerId`;
      const worker = await tx.worker.findFirst({ where: { id: e.workerId } });
      if (!worker) throw new AppError("VALIDATION", "Worker not found", { [field]: "Worker not found" });
      if (worker.leftOn && worker.leftOn < input.date) throw new AppError("VALIDATION", `${worker.name} had left by this date`, { [field]: "Worker had left" });

      // The worker's assignment to this site (and its rate history). Guests get one created on the fly.
      let ws = await tx.workerSite.findFirst({ where: { workerId: e.workerId, siteId: input.siteId }, include: { rates: true } });
      if (!ws) {
        if (e.ratePerDay && !ctx.can("payroll:rates")) throw forbidden("Setting a rate needs the rates permission");
        const other = await tx.workerSite.findMany({ where: { workerId: e.workerId }, include: { rates: true } });
        const borrowed = other.flatMap((o) => o.rates).sort((a, b) => +b.effectiveFrom - +a.effectiveFrom)[0]?.ratePerDay;
        const rate = e.ratePerDay ?? borrowed;
        const needsRate = e.status === "PRESENT" || e.status === "HALF";
        if (!rate && needsRate) throw new AppError("VALIDATION", `${worker.name} has no rate here. Enter the pay for this day`, { [`entries.${i}.ratePerDay`]: "Rate needed" });
        const created = await tx.workerSite.create({
          data: { workerId: e.workerId, siteId: input.siteId, cycle: e.cycle ?? other[0]?.cycle ?? "DAILY", active: e.permanent ?? false } as never,
        });
        const rates = rate ? [await tx.workerRate.create({ data: { workerSiteId: created.id, ratePerDay: rate, effectiveFrom: input.date } as never })] : [];
        ws = { ...created, rates };
      } else if (e.permanent && !ws.active) {
        await tx.workerSite.update({ where: { id: ws.id }, data: { active: true } });
      }

      const rate = rateForDay(ws.rates, input.date)?.ratePerDay ?? null;
      const needsRate = e.status === "PRESENT" || e.status === "HALF";
      const existing = await tx.attendance.findFirst({ where: { workerId: e.workerId, siteId: input.siteId, date: input.date } });
      if (e.dayRate !== undefined && !ctx.can("payroll:rates")) throw forbidden("Changing the pay for a day needs the rates permission");
      const snapshot = e.dayRate ?? (existing && existing.rateSnapshot > 0n ? existing.rateSnapshot : rate);
      if (!snapshot && needsRate) throw new AppError("VALIDATION", `${worker.name} has no fixed rate. Enter the pay for this day`, { [`entries.${i}.workerId`]: "No rate" });

      const amount = dayEarning({ status: e.status, ratePerDay: snapshot ?? 0n, overtimeHours: e.overtimeHours, hoursPerDay: settings.hoursPerDay, overtimeMultiplier });
      const data = { status: e.status, overtimeHours: e.overtimeHours ?? 0, note: e.note ?? null, amount, rateSnapshot: snapshot ?? 0n };
      const att = existing
        ? await tx.attendance.update({ where: { id: existing.id }, data: { ...data, markedById: ctx.user.id } })
        : await tx.attendance.create({ data: { ...data, workerId: e.workerId, siteId: input.siteId, date: input.date, markedById: ctx.user.id } as never });

      // Keep the ledger's EARNING entry in step with the attendance row.
      const entry = await tx.workerLedgerEntry.findFirst({ where: { attendanceId: att.id } });
      const dueOn = dueDate(ws.cycle, input.date, settings.weekEndDay);
      if (entry) {
        if (entry.amount !== amount) await tx.workerLedgerEntry.update({ where: { id: entry.id }, data: { amount, dueOn } });
      } else if (amount > 0n) {
        await tx.workerLedgerEntry.create({
          data: { workerId: e.workerId, type: "EARNING", amount, date: input.date, dueOn, attendanceId: att.id, createdById: ctx.user.id } as never,
        });
      }

      // Warnings (never block the save).
      const last = await lastPayoutDate(ctx, e.workerId);
      if (existing && existing.amount !== amount && last && input.date <= last) {
        warnings.push({ workerId: e.workerId, code: "BEFORE_LAST_PAYOUT", message: `${worker.name}: this day is before the last payout, so the balance changed` });
      }
      const elsewhere = await tx.attendance.findMany({ where: { workerId: e.workerId, date: input.date, siteId: { not: input.siteId } } });
      if (units(e.status) + elsewhere.reduce((s, r) => s + units(r.status), 0) > 1) {
        warnings.push({ workerId: e.workerId, code: "DOUBLE_SITE", message: `${worker.name} is marked for more than one day across sites` });
      }
      if (existing && (existing.status !== e.status || existing.amount !== amount)) {
        await audit({ ...auditWho(ctx), action: "attendance.edit", entityType: "attendance", entityId: att.id, before: { status: existing.status, amount: existing.amount }, after: { status: e.status, amount } }, tx as never);
      }
      wages += amount;
      if (e.status === "PENDING") pending++;
    }
    return { saved: input.entries.length, pending, wages };
  });
  return { ...result, warnings };
}

const auditWho = (ctx: TenantCtx) => ({ orgId: ctx.orgId, actorUserId: ctx.user.id, actorIsAdmin: isAdminActor(ctx) });

// ── monthly sheet (muster) ──────────────────────────────────────────────────
export async function getSheet(ctx: TenantCtx, q: z.infer<typeof sheetQuery>) {
  await assertSiteAllowed(ctx, q.siteId);
  let from: Date, to: Date;
  if (q.from && q.to) {
    from = new Date(`${q.from}T00:00:00.000Z`);
    to = new Date(`${q.to}T00:00:00.000Z`);
  } else {
    const [y, m] = q.month!.split("-").map(Number) as [number, number];
    from = new Date(Date.UTC(y, m - 1, 1));
    to = new Date(Date.UTC(y, m, 0));
  }
  if (Number.isNaN(+from) || Number.isNaN(+to)) throw invalidState("Bad date");
  if (to < from) throw invalidState("The end date is before the start date");
  const span = Math.round((+to - +from) / 86_400_000) + 1;
  if (span > 62) throw invalidState("Pick a range of up to 62 days");
  const dates = Array.from({ length: span }, (_, i) => new Date(+from + i * 86_400_000).toISOString().slice(0, 10));
  const rows = await ctx.db.attendance.findMany({
    where: { siteId: q.siteId, date: { gte: from, lte: to } },
    include: { worker: { select: { id: true, name: true } } },
    orderBy: [{ worker: { name: "asc" } }, { date: "asc" }],
  });
  const byWorker = new Map<string, { workerId: string; name: string; days: Record<string, { status: AttendanceStatus; amount: bigint }>; daysWorked: number; earned: bigint }>();
  for (const r of rows) {
    const w = byWorker.get(r.workerId) ?? { workerId: r.workerId, name: r.worker.name, days: {}, daysWorked: 0, earned: 0n };
    w.days[r.date.toISOString().slice(0, 10)] = { status: r.status, amount: r.amount };
    w.daysWorked += units(r.status);
    w.earned += r.amount;
    byWorker.set(r.workerId, w);
  }
  if (!(await ctx.db.site.findFirst({ where: { id: q.siteId } }))) throw notFound("Site");
  // Everyone assigned to the site gets a row, even with no marks yet, so empty days can be filled in from the sheet.
  const assigned = await ctx.db.workerSite.findMany({
    where: { siteId: q.siteId, active: true, worker: { OR: [{ leftOn: null }, { leftOn: { gte: from } }] } },
    include: { worker: { select: { id: true, name: true } } },
  });
  for (const a of assigned) {
    if (!byWorker.has(a.workerId)) byWorker.set(a.workerId, { workerId: a.workerId, name: a.worker.name, days: {}, daysWorked: 0, earned: 0n });
  }
  const workers = [...byWorker.values()].sort((x, y) => x.name.localeCompare(y.name));
  return { siteId: q.siteId, month: q.month ?? null, from: dates[0]!, to: dates[dates.length - 1]!, dates, daysInMonth: dates.length, workers };
}

// ── one worker, one month (the worker's own calendar) ───────────────────────
/** Every marked day of one worker in a month across sites, the sites they can be marked at, and the last payout date. */
export async function getWorkerMonth(ctx: TenantCtx, workerId: string, q: z.infer<typeof monthQuery>) {
  await requireWorker(ctx, workerId);
  const [y, m] = q.month.split("-").map(Number) as [number, number];
  const from = new Date(Date.UTC(y, m - 1, 1));
  const to = new Date(Date.UTC(y, m, 0));
  if (Number.isNaN(+from)) throw invalidState("Bad month");
  const allowed = await allowedSiteIds(ctx);
  const [rows, sites, last] = await Promise.all([
    ctx.db.attendance.findMany({
      where: { workerId, date: { gte: from, lte: to }, ...(allowed ? { siteId: { in: allowed } } : {}) },
      include: { site: { select: { name: true } } },
      orderBy: [{ date: "asc" }],
    }),
    ctx.db.workerSite.findMany({
      where: { workerId, active: true, ...(allowed ? { siteId: { in: allowed } } : {}) },
      include: { site: { select: { name: true } } },
      orderBy: { site: { name: "asc" } },
    }),
    lastPayoutDate(ctx, workerId),
  ]);
  const days = rows.map((r) => ({
    date: r.date.toISOString().slice(0, 10),
    siteId: r.siteId,
    siteName: r.site.name,
    status: r.status,
    overtimeHours: Number(r.overtimeHours),
    note: r.note,
    amount: r.amount,
  }));
  return {
    month: q.month,
    daysInMonth: to.getUTCDate(),
    days,
    sites: sites.map((s) => ({ siteId: s.siteId, siteName: s.site.name, cycle: s.cycle })),
    lastPayoutDate: last ? last.toISOString().slice(0, 10) : null,
    totals: { daysWorked: days.reduce((s, d) => s + units(d.status), 0), earned: days.reduce((s, d) => s + d.amount, 0n) },
  };
}

// ── today across all sites ──────────────────────────────────────────────────
/** Per site: how many workers, how many are marked for the date, and the day's wages. Drives "N sites marked today". */
export async function getOverview(ctx: TenantCtx, q: z.infer<typeof overviewQuery>) {
  const allowed = await allowedSiteIds(ctx);
  const siteWhere = { active: true, ...(allowed ? { id: { in: allowed } } : {}) };
  const sites = await ctx.db.site.findMany({ where: siteWhere, orderBy: { name: "asc" }, select: { id: true, name: true } });
  const ids = sites.map((s) => s.id);
  const [assigned, att] = await Promise.all([
    ctx.db.workerSite.groupBy({
      by: ["siteId"],
      where: { siteId: { in: ids }, active: true, worker: { OR: [{ leftOn: null }, { leftOn: { gte: q.date } }] } },
      _count: true,
    }),
    ctx.db.attendance.groupBy({ by: ["siteId", "status"], where: { siteId: { in: ids }, date: q.date }, _count: true, _sum: { amount: true } }),
  ]);
  const assignedBy = new Map(assigned.map((a) => [a.siteId, a._count]));
  const rows = sites.map((s) => {
    const mine = att.filter((a) => a.siteId === s.id);
    const n = (st: AttendanceStatus) => mine.find((a) => a.status === st)?._count ?? 0;
    const marked = n("PRESENT") + n("HALF") + n("ABSENT");
    const total = assignedBy.get(s.id) ?? 0;
    return {
      siteId: s.id,
      siteName: s.name,
      assigned: total,
      marked,
      unmarked: Math.max(0, total - marked),
      present: n("PRESENT"),
      half: n("HALF"),
      absent: n("ABSENT"),
      wages: mine.reduce((sum, a) => sum + (a._sum.amount ?? 0n), 0n),
      done: total > 0 && marked >= total,
    };
  });
  return { date: q.date, sites: rows, sitesDone: rows.filter((r) => r.done).length, sitesTotal: rows.length };
}
