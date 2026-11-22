import { vi } from "vitest";
import { loadTestEnv } from "./env";

// Point Prisma at the test database BEFORE any app module creates its client.
const { testUrl } = loadTestEnv();
process.env.DATABASE_URL = testUrl;
process.env.DIRECT_URL = testUrl;

vi.mock("next/headers", async () => {
  const { jar } = await import("./cookies");
  return {
    cookies: async () => ({
      get: (name: string) => (jar.has(name) ? { name, value: jar.get(name)! } : undefined),
      set: (name: string, value: string) => { jar.set(name, value); },
      delete: (name: string) => { jar.delete(name); },
    }),
  };
});
