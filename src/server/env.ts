import { z } from "zod";

const schema = z.object({
  DATABASE_URL: z.string().min(1),
  DIRECT_URL: z.string().optional(),
  /** Key material for encrypting secrets at rest (e.g. staff two-step secrets). Required in production. */
  APP_SECRET: z.string().min(16, "APP_SECRET must be at least 16 characters").optional(),
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
});

/** Validated environment. Import this instead of reading process.env directly. */
export const env = schema.parse(process.env);

const DEV_APP_SECRET = "dev-only-insecure-app-secret-change-me";

/** The secret used to encrypt data at rest. Falls back to a fixed dev value ONLY outside production. */
export function appSecret(): string {
  if (env.APP_SECRET) return env.APP_SECRET;
  if (env.NODE_ENV === "production") throw new Error("APP_SECRET must be set in production");
  return DEV_APP_SECRET;
}
