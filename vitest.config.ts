import { defineConfig } from "vitest/config";
import path from "node:path";

/** Fast unit tests: pure logic only, no database. Integration tests live in vitest.int.config.ts (`pnpm test:int`). */
export default defineConfig({
  resolve: { alias: { "@": path.resolve(import.meta.dirname, "src") } },
  test: { environment: "node", include: ["src/**/*.test.ts"], exclude: ["**/node_modules/**", "src/**/*.int.test.ts"], fileParallelism: false },
});
