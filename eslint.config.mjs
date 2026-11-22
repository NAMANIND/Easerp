import { defineConfig, globalIgnores } from "eslint/config";
import next from "eslint-config-next";

export default defineConfig([
  ...next,
  globalIgnores([".next/**", "node_modules/**", "prototype/**", "docs/**", "next-env.d.ts"]),
]);
