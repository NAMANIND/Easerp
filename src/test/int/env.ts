/**
 * Where the integration tests run. They use the same Postgres server as development but a DIFFERENT database,
 * named `easerp_test`. Every entry point refuses to continue unless the database name ends with `_test`.
 */
import { existsSync } from "node:fs";

export const TEST_DB_NAME = "easerp_test";

export function loadTestEnv() {
  if (existsSync(".env")) { try { process.loadEnvFile(".env"); } catch { /* already loaded or unreadable */ } }

  const explicit = process.env.TEST_DATABASE_URL;
  const base = process.env.DATABASE_URL;
  if (!explicit && !base) throw new Error("Set DATABASE_URL (or TEST_DATABASE_URL) so the test database can be located.");

  const testUrl = explicit ?? withDb(base!, TEST_DB_NAME);
  const dbName = decodeURIComponent(new URL(testUrl).pathname.replace(/^\//, ""));
  assertTestDb(dbName);

  // To CREATE the database we connect to the server's default database. Nothing else is ever run against it.
  const adminUrl = explicit ? withDb(testUrl, "postgres") : (base ?? withDb(testUrl, "postgres"));
  return { testUrl, adminUrl, dbName };
}

export function assertTestDb(name: string) {
  if (!name.endsWith("_test")) throw new Error(`Refusing to run integration tests against database "${name}": its name must end with "_test".`);
}

function withDb(url: string, name: string) {
  const u = new URL(url);
  u.pathname = `/${name}`;
  u.search = "";
  return u.toString();
}
