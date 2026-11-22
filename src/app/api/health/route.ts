import { NextResponse } from "next/server";
import { db } from "@/server/db/client";

export const dynamic = "force-dynamic";

/** GET /api/health — is the app up and can it reach its database? No secrets, no auth. */
export async function GET() {
  try {
    await db.$queryRaw`SELECT 1`;
    return NextResponse.json({ status: "ok", db: "up", time: new Date().toISOString() }, { headers: { "cache-control": "no-store" } });
  } catch {
    return NextResponse.json({ status: "error", db: "down", time: new Date().toISOString() }, { status: 503, headers: { "cache-control": "no-store" } });
  }
}
