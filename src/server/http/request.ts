import type { NextRequest } from "next/server";

/** IP and user-agent for session/audit rows. */
export const clientMeta = (req: NextRequest) => ({
  ip: req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null,
  userAgent: req.headers.get("user-agent"),
});

/**
 * The address people use to reach the app, for links we hand out (share links). Behind a proxy or host,
 * `req.nextUrl.origin` can be the internal address, so prefer APP_URL, then the forwarded host and protocol.
 */
export function publicOrigin(req: NextRequest): string {
  const fixed = process.env.APP_URL?.trim().replace(/\/+$/, "");
  if (fixed) return fixed;
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  if (!host) return req.nextUrl.origin;
  const proto = req.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() ?? req.nextUrl.protocol.replace(":", "");
  return `${proto}://${host.split(",")[0]!.trim()}`;
}
