import { execFileSync } from "node:child_process";
import { PrismaClient } from "@prisma/client";
import { loadTestEnv } from "./env";

/** Runs once before all integration tests: create easerp_test, migrate it, and empty every table. */
export default async function setup() {
  const { testUrl, adminUrl, dbName } = loadTestEnv();

  const admin = new PrismaClient({ datasources: { db: { url: adminUrl } } });
  try {
    await admin.$executeRawUnsafe(`CREATE DATABASE "${dbName}"`);
  } catch (e) {
    if (!/already exists/i.test(String(e))) throw e;
  } finally {
    await admin.$disconnect();
  }

  execFileSync("pnpm", ["exec", "prisma", "migrate", "deploy"], { env: { ...process.env, DATABASE_URL: testUrl, DIRECT_URL: testUrl }, stdio: "pipe" });

  const test = new PrismaClient({ datasources: { db: { url: testUrl } } });
  try {
    const rows = await test.$queryRaw<{ tablename: string }[]>`SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
    if (rows.length) await test.$executeRawUnsafe(`TRUNCATE ${rows.map((r) => `"${r.tablename}"`).join(", ")} RESTART IDENTITY CASCADE`);
  } finally {
    await test.$disconnect();
  }
}
