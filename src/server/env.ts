import { z } from "zod";

const schema = z.object({
  DATABASE_URL: z.string().min(1),
  DIRECT_URL: z.string().optional(),
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
});

/** Validated environment. Import this instead of reading process.env directly. */
export const env = schema.parse(process.env);
