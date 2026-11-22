import { defineConfig } from "vitest/config";
import path from "node:path";

/**
 * Integration tests: real services against a REAL Postgres database named `easerp_test` (never the dev database).
 * Run with `pnpm test:int`. The global setup creates the database, applies migrations and empties every table.
 */
export default defineConfig({
  resolve: { alias: { "@": path.resolve(import.meta.dirname, "src") } },
  test: {
    environment: "node",
    include: ["src/**/*.int.test.ts"],
    globalSetup: ["src/test/int/global-setup.ts"],
    setupFiles: ["src/test/int/setup.ts"],
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 60_000,
  },
});
