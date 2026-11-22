import { NextResponse } from "next/server";
import { AppError } from "./errors";

/** JSON.stringify that turns BigInt (paise) into strings. Clients convert with shared/money. */
export function toJson(value: unknown): string {
  return JSON.stringify(value, (_k, v) => (typeof v === "bigint" ? v.toString() : v));
}

export function ok<T>(data: T, init?: { status?: number; meta?: Record<string, unknown> }) {
  const body = init?.meta ? { data, meta: init.meta } : { data };
  return new NextResponse(toJson(body), {
    status: init?.status ?? 200,
    headers: { "content-type": "application/json" },
  });
}

export function fail(error: AppError) {
  return new NextResponse(
    toJson({ error: { code: error.code, message: error.message, fields: error.fields } }),
    { status: error.status, headers: { "content-type": "application/json" } },
  );
}
