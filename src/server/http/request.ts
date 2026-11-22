import type { NextRequest } from "next/server";

/** IP and user-agent for session/audit rows. */
export const clientMeta = (req: NextRequest) => ({
  ip: req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null,
  userAgent: req.headers.get("user-agent"),
});
