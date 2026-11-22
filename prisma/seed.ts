import { PrismaClient } from "@prisma/client";
import { hash } from "@node-rs/argon2";

const db = new PrismaClient();

/** Dev seed: first platform admin + two starter plans. Safe to re-run. */
async function main() {
  const email = (process.env.SEED_ADMIN_EMAIL ?? "admin@easerp.local").toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD ?? "ChangeMe123!";

  const user = await db.user.upsert({
    where: { email },
    update: {},
    create: { name: "Platform Admin", email, passwordHash: await hash(password) },
  });
  await db.platformAdmin.upsert({ where: { userId: user.id }, update: {}, create: { userId: user.id } });

  await db.plan.upsert({
    where: { code: "starter" },
    update: {},
    create: { code: "starter", name: "Starter", maxUsers: 5, maxSites: 3, modules: ["MONEY", "PAYROLL"] },
  });
  await db.plan.upsert({
    where: { code: "growth" },
    update: {},
    create: { code: "growth", name: "Growth", maxUsers: 25, maxSites: 20, modules: ["MONEY", "PAYROLL", "BILLING", "REPORTS"] },
  });
  console.log(`Seeded platform admin ${email}${process.env.SEED_ADMIN_PASSWORD ? "" : " (default dev password)"}`);
}

main().finally(() => db.$disconnect());
